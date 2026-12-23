from fastapi import APIRouter, Depends

from accountable import rules
from accountable.deps import get_today

router = APIRouter()


@router.get("/meta")
def meta(today=Depends(get_today)):
    return {
        "stages": [
            {"key": s, "label": rules.STAGE_LABELS[s], "probability": rules.USUAL_PROBABILITY[s]}
            for s in rules.STAGES
        ],
        "statuses": rules.STATUSES,
        "activity_types": rules.ACTIVITY_TYPES,
        "today": today.isoformat(),
    }
