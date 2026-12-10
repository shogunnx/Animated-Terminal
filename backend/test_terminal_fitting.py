import base64
import json

import httpx
import pytest

from terminal_fitting import MODEL, run_edit


def test_single_private_generation_and_price_gate():
    import asyncio

    async def run():
        posted = []
        price = [0.04]

        def respond(request):
            assert request.headers["authorization"] == "Key fixture"
            if request.method == "GET":
                assert request.url.host == "api.fal.ai"
                assert request.url.params["endpoint_id"] == MODEL
                return httpx.Response(200, json={"prices": [{
                    "endpoint_id": MODEL, "unit": "image",
                    "currency": "USD", "unit_price": price[0],
                }]})
            assert request.url.host == "fal.run"
            assert request.headers["X-Fal-Store-IO"] == "0"
            assert request.headers["X-Fal-No-Retry"] == "1"
            assert request.headers["X-App-Fal-Disable-Fallback"] == "true"
            posted.append(json.loads(request.content))
            return httpx.Response(200, json={"images": [{
                "url": "data:image/jpeg;base64," + base64.b64encode(b"fixture").decode(),
            }]})

        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            credentials = {"Authorization": "Key fixture"}
            assert await run_edit(client, credentials, "data:image/jpeg;base64,aQ==", "outfit") == b"fixture"
            assert len(posted) == 1
            assert posted[0]["num_images"] == 1
            assert posted[0]["sync_mode"] is True
            price[0] = 0.05
            with pytest.raises(ValueError, match="price"):
                await run_edit(client, credentials, "data:image/jpeg;base64,aQ==", "outfit")
            assert len(posted) == 1

    asyncio.run(run())


def test_historical_view_keeps_context_and_only_edits_after_authorization(monkeypatch):
    from io import BytesIO
    from unittest.mock import AsyncMock
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from PIL import Image
    import terminal_fitting as fitting

    app = FastAPI()
    app.include_router(fitting.router)
    bridge_key = "fixture" * 6
    monkeypatch.setenv("NEXUS_TERMINAL_DISCOVERY_BRIDGE_KEY", bridge_key)
    monkeypatch.setenv("FAL_KEY", "fixture")
    client_type = httpx.AsyncClient
    monkeypatch.setattr(fitting.httpx, "AsyncClient", lambda **kwargs: client_type(
        transport=httpx.MockTransport(lambda request: pytest.fail("unexpected provider request")), **kwargs))
    edit = AsyncMock(return_value=b"fixture-jpeg")
    monkeypatch.setattr(fitting, "run_edit", edit)
    image = BytesIO()
    Image.new("RGB", (10, 10)).save(image, format="JPEG")
    url = "/api/internal/nexus-terminal/fitting/historical-view"
    with TestClient(app) as client:
        assert client.post(url, content=image.getvalue()).status_code == 401
        edit.assert_not_awaited()
        response = client.post(url, content=image.getvalue(), headers={
            "Authorization": "Bearer " + bridge_key, "Content-Type": "image/jpeg",
            "X-Fitting-Max-Cents": "4",
            "X-Historical-Brief": base64.b64encode(b"Year: 1995. Historical occupant: Kmart").decode(),
        })
        assert response.status_code == 200
        assert response.headers["X-Fitting-Cents"] == "4"
    edit.assert_awaited_once()
    prompt = edit.await_args.args[-1]
    assert edit.await_args.kwargs["aspect_ratio"] == "1:1"
    assert "exact camera view" in prompt and "Historical occupant: Kmart" in prompt


def test_multi_edit_quotes_multi_model_and_sends_current_then_period():
    import asyncio
    from terminal_fitting import HISTORICAL_MULTI_MODEL

    def respond(request):
        if request.method == "GET":
            assert request.url.params["endpoint_id"] == HISTORICAL_MULTI_MODEL
            return httpx.Response(200, json={"prices": [{"endpoint_id": HISTORICAL_MULTI_MODEL,
                "unit": "image", "currency": "USD", "unit_price": 0.04}]})
        assert request.url.path == "/" + HISTORICAL_MULTI_MODEL
        payload = json.loads(request.content)
        assert payload["image_urls"] == ["current", "period"]
        assert "image_url" not in payload and payload["num_images"] == 1
        assert payload["aspect_ratio"] == "3:2"
        return httpx.Response(200, json={"images": [{"url": "data:image/jpeg;base64,YWJj"}]})

    async def main():
        async with httpx.AsyncClient(transport=httpx.MockTransport(respond)) as client:
            result = await run_edit(client, {"Authorization": "Key test"}, "current", "historical edit",
                                    period_uri="period", aspect_ratio="3:2")
        assert result == b"abc"

    asyncio.run(main())
