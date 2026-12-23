from pydantic import BaseModel

from accountable.schemas.activities import Linked, TimelineEntry
from accountable.schemas.common import Money


class Summary(BaseModel):
    overdue_follow_ups: int
    late_deals: int


class MoneyFigure(BaseModel):
    value: Money
    this_month: Money


class CountFigure(BaseModel):
    count: int
    this_month: int


class PipelineFigure(BaseModel):
    value: Money
    count: int


class ExpectedFigure(BaseModel):
    value: Money
    share: int | None


class Figures(BaseModel):
    revenue_won: MoneyFigure
    deals_won: CountFigure
    open_pipeline: PipelineFigure
    expected: ExpectedFigure


class Month(BaseModel):
    month: str
    label: str
    year: int
    current: bool
    revenue: Money
    won: int
    lost: int


class BestMonth(BaseModel):
    month: str
    label: str
    revenue: Money


class BandStage(BaseModel):
    stage: str
    value: Money
    count: int
    expected: Money


class FunnelStage(BaseModel):
    stage: str
    value: Money
    count: int


class FunnelStep(BaseModel):
    from_stage: str
    to_stage: str
    share: int | None
    dropped: Money


class Funnel(BaseModel):
    stages: list[FunnelStage]
    steps: list[FunnelStep]
    weakest: int | None
    win_rate: int | None


class FollowUp(BaseModel):
    id: int
    type: str
    description: str
    follow_up_date: str
    deal: Linked | None
    contact: Linked | None


class FollowUps(BaseModel):
    overdue: list[FollowUp]
    upcoming: list[FollowUp]
    later: list[FollowUp]


class Dashboard(BaseModel):
    today: str
    summary: Summary
    figures: Figures
    months: list[Month]
    best_month: BestMonth | None
    band: list[BandStage]
    funnel: Funnel
    follow_ups: FollowUps
    recent: list[TimelineEntry]
