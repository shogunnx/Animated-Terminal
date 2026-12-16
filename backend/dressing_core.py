"""Public wardrobe labels shared by DressingRoom and the paired Nexus client."""
import json
from pathlib import Path
from fastapi import APIRouter, HTTPException

router = APIRouter()
CATALOG = json.loads(Path(__file__).with_name("dressing_core.json").read_text(encoding="utf-8"))
GROUPS = {"top": ("tops",), "bottom": ("bottoms",),
          "footwear": ("shoes", "sneakers", "sensualShoes"),
          "hair": ("hairstyles", "iconicHair")}


@router.get("/api/dressing-room/core")
def wardrobe():
    return CATALOG


def fitting_items(description):
    if not description.startswith("YOU1:"):
        if not 1 <= len(description) <= 300:
            raise HTTPException(400, "Invalid outfit description")
        return {"outfit": description}
    try:
        values = json.loads(description[5:])
        if not isinstance(values, dict) or not values.keys() <= {*GROUPS, "outfit"}:
            raise ValueError()
        if not any(k in values for k in GROUPS):
            raise ValueError()
        for k, value in values.items():
            if not isinstance(value, str) or not 1 <= len(value.strip()) <= 300:
                raise ValueError()
            if k in GROUPS and not any(value in CATALOG[group] for group in GROUPS[k]):
                raise ValueError()
    except (ValueError, TypeError, RecursionError):
        raise HTTPException(400, "Refresh the wardrobe and reselect your items") from None
    if values.get("hair") in CATALOG["iconicHair"]:
        values["hair"] += " hairstyle (cosplay-accurate styling of the person's own hair)"
    return values
