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
