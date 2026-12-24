import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { Toaster } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePipeline } from "../api/queries";
import { STAGE_LABELS, STAGES, type Stage } from "../api/types";
import { FormProvider } from "../components/Forms";
import { makeDeal, makePipeline, TODAY, USUAL } from "../test/boardAndFormFixtures";
import { mockApi, renderWithProviders } from "../test/render";
import { Board, dropPlace } from "./Board";

const fleet = makeDeal(1, "Fleet pilot", { value: 48000, main_contact_name: "Maria Lopez" });
const renewal = makeDeal(2, "Clinic renewal", { value: 12000, late: true, close_date: "2026-12-01" });
const expansion = makeDeal(3, "Warehouse expansion", { stage: "qualified", value: 5000 });
const pipeline = makePipeline([fleet, renewal, expansion]);
const NAMES = [fleet, renewal, expansion].map((deal) => deal.name);

function PipelineBoard() {
  const board = usePipeline();
  return board.data ? <Board board={board.data.columns} usual={USUAL} today={TODAY} /> : null;
}

function WhereAmI() {
  return <output aria-label="Address">{useLocation().pathname}</output>;
}

function renderBoard() {
  return renderWithProviders(
    <FormProvider>
      <PipelineBoard />
      <WhereAmI />
      <Toaster />
    </FormProvider>,
    { route: "/pipeline" },
  );
}

// jsdom has no layout, so give the columns and cards a simple one: columns side by side, cards stacked.
const columnStage = (list: Element) =>
  STAGES.find((s) => list.getAttribute("aria-label") === `${STAGE_LABELS[s]} deals`) as Stage;

const columnRect = (stage: Stage) => new DOMRect(STAGES.indexOf(stage) * 300, 50, 280, 400);
const cardRect = (stage: Stage, index: number) => new DOMRect(columnRect(stage).x + 10, 60 + index * 80, 260, 70);

function placedCardRect(card: Element) {
  const list = card.closest("ol")!;
  return cardRect(columnStage(list), [...list.querySelectorAll("[data-deal-id]")].indexOf(card));
}

/** The lifted copy is measured without its transform, so it stays where the card was picked up. */
function liftedRect(overlay: Element) {
  const deal = Object.values(pipeline.columns)
    .flat()
    .find((d) => overlay.textContent?.startsWith(d.name));
  return deal ? cardRect(deal.stage, deal.position) : new DOMRect();
}

function layOutBoard() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    if (this.matches("ol[aria-label$=' deals']")) return columnRect(columnStage(this));
    if (this.matches("[data-deal-id]")) return placedCardRect(this);
    if (this.querySelector(".lifted")) return liftedRect(this);
    return new DOMRect();
  });
}

const column = (stage: Stage) => screen.getByRole("region", { name: STAGE_LABELS[stage] });
const cardsIn = (stage: Stage) =>
  within(screen.getByRole("list", { name: `${STAGE_LABELS[stage]} deals` }))
    .queryAllByRole("button")
    .map((card) => NAMES.find((name) => card.textContent?.startsWith(name)));
const card = (name: string) => screen.getByRole("button", { name: new RegExp(name) });

beforeEach(() => {
  layOutBoard();
  // Drop animations use the Web Animations API, which jsdom lacks; reduced motion turns them off.
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) => ({ matches: query.includes("reduce"), media: query }) as MediaQueryList,
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Board: columns and cards (P1, P3, P5, P6)", () => {
  it("shows a column per stage with its figures, and each card's details", async () => {
    mockApi({ "/api/pipeline": { body: pipeline } });
    renderBoard();
    await screen.findByText("Fleet pilot");

    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "New",
      "Qualified",
      "Proposal",
      "Negotiation",
      "Won",
      "Lost",
    ]);
    const newColumn = column("new");
    expect(within(newColumn).getByLabelText("2 deals")).toBeInTheDocument();
    expect(within(newColumn).getByTestId("new-value")).toHaveTextContent("$60,000");
    expect(within(newColumn).getByTestId("new-expected")).toHaveTextContent("$6,000");
    expect(within(column("won")).queryByText("Expected")).not.toBeInTheDocument();

    const fleetCard = card("Fleet pilot");
    expect(fleetCard).toHaveTextContent("Maria Lopez");
    expect(fleetCard).toHaveTextContent("$48,000");
    expect(fleetCard).toHaveTextContent("1 Feb 2027");
    expect(fleetCard).toHaveTextContent("10%");
    expect(within(fleetCard).queryByText("Late")).not.toBeInTheDocument();
    const renewalCard = card("Clinic renewal");
    expect(renewalCard).toHaveTextContent("No main contact");
    expect(within(renewalCard).getByText("Late")).toBeInTheDocument();
  });

  it("opens the deal on a click or Enter", async () => {
    const user = userEvent.setup();
    mockApi({ "/api/pipeline": { body: pipeline } });
    renderBoard();
    await user.click(await screen.findByText("Fleet pilot"));
    expect(screen.getByLabelText("Address")).toHaveTextContent("/deals/1");

    card("Clinic renewal").focus();
    await user.keyboard("{Enter}");
    expect(screen.getByLabelText("Address")).toHaveTextContent("/deals/2");
  });

  it("opens the Add deal form at the column's stage (P7)", async () => {
    const user = userEvent.setup();
    mockApi({
      "/api/pipeline": { body: pipeline },
      "/api/meta": {
        body: {
          stages: STAGES.map((key) => ({ key, label: STAGE_LABELS[key], probability: USUAL[key] })),
          statuses: [],
          activity_types: [],
          today: TODAY,
        },
      },
      "/api/organizations": { body: [] },
      "/api/contacts": { body: [] },
    });
    renderBoard();
    await user.click(await screen.findByRole("button", { name: "Add deal in Proposal" }));
    const dialog = await screen.findByRole("dialog", { name: "Add deal" });
    expect(await within(dialog).findByLabelText("Stage")).toHaveValue("proposal");
    expect(within(dialog).getByLabelText("Probability (%)")).toHaveValue("50");
  });
});

const moved = (stage: Stage, extra: object, columns: object) => ({
  body: { deal: { ...fleet, stage, ...extra }, changed: { stage, ...extra }, columns },
});

const pipelineReads = (fetchMock: ReturnType<typeof mockApi>) =>
  fetchMock.mock.calls.filter(([url, init]) => url === "/api/pipeline" && init?.method === "GET").length;

async function pickUp(user: ReturnType<typeof userEvent.setup>, name: string) {
  await screen.findByText(name);
  card(name).focus();
  await user.keyboard("[Space]");
}

describe("Board: keyboard moves (P2, P4, P8, P9)", () => {
  it("moves a card to another column, and the figures change before the server replies", async () => {
    const user = userEvent.setup();
    let release!: () => void;
    const replied = new Promise<void>((resolve) => (release = resolve));
    const fetchMock = mockApi({
      "/api/pipeline": { body: pipeline },
      "POST /api/deals/1/move": moved("qualified", { probability: 25 }, { new: [2], qualified: [1, 3] }),
    });
    const answer = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (input, init) => {
      if (init?.method === "POST") await replied;
      return answer(input, init);
    });
    renderBoard();

    await pickUp(user, "Fleet pilot");
    expect(await screen.findByText("Picked up Fleet pilot. It's in New, position 1 of 2.")).toBeInTheDocument();
    await user.keyboard("[ArrowRight]");
    expect(await screen.findByText(/Fleet pilot is in Qualified, position \d of 2\./)).toBeInTheDocument();
    await user.keyboard("[Space]");

    expect(within(column("new")).getByLabelText("1 deals")).toBeInTheDocument();
    expect(within(column("qualified")).getByLabelText("2 deals")).toBeInTheDocument();
    expect(card("Fleet pilot")).toHaveTextContent("25%");
    expect(cardsIn("qualified")).toEqual(["Fleet pilot", "Warehouse expansion"]);
    const [, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(init?.body))).toEqual({ stage: "qualified", index: 0 });

    release();
    await waitFor(() => expect(cardsIn("qualified")).toEqual(["Fleet pilot", "Warehouse expansion"]));
    expect(pipelineReads(fetchMock)).toBe(1);
  });

  it("says what else changed after a drop on Won", async () => {
    const user = userEvent.setup();
    mockApi({
      "/api/pipeline": { body: pipeline },
      "POST /api/deals/1/move": moved("won", { probability: 100, close_date: TODAY }, { new: [2], won: [1] }),
    });
    renderBoard();

    await pickUp(user, "Fleet pilot");
    for (let step = 0; step < 4; step++) await user.keyboard("[ArrowRight]");
    await user.keyboard("[Space]");

    expect(await screen.findByText("Fleet pilot dropped in Won, position 1 of 1.")).toBeInTheDocument();
    expect(await screen.findByText("Marked as Won. Close date set to today, probability 100%.")).toBeInTheDocument();
    expect(cardsIn("won")).toEqual(["Fleet pilot"]);
    expect(card("Fleet pilot")).toHaveTextContent("100%");
  });

  it("moves a card down its own column", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "/api/pipeline": { body: pipeline },
      "POST /api/deals/1/move": moved("new", {}, { new: [2, 1] }),
    });
    renderBoard();

    await pickUp(user, "Fleet pilot");
    await user.keyboard("[ArrowDown]");
    await user.keyboard("[Space]");

    await waitFor(() => expect(cardsIn("new")).toEqual(["Clinic renewal", "Fleet pilot"]));
    const [, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(init?.body))).toEqual({ stage: "new", index: 1 });
  });

  it("puts the card back and says so when the move fails, then reloads the board", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "/api/pipeline": { body: pipeline },
      "POST /api/deals/1/move": { status: 500, body: { detail: "Something went wrong. Try again." } },
    });
    renderBoard();

    await pickUp(user, "Fleet pilot");
    await user.keyboard("[ArrowRight]");
    await user.keyboard("[Space]");

    expect(await screen.findByText("Couldn't move Fleet pilot, so it's back where it was.")).toBeInTheDocument();
    expect(cardsIn("new")).toEqual(["Fleet pilot", "Clinic renewal"]);
    expect(cardsIn("qualified")).toEqual(["Warehouse expansion"]);
    await waitFor(() => expect(pipelineReads(fetchMock)).toBe(2));
  });

  it("cancels a move with Escape", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({ "/api/pipeline": { body: pipeline } });
    renderBoard();

    await pickUp(user, "Fleet pilot");
    await user.keyboard("[ArrowRight]");
    await user.keyboard("[Escape]");

    expect(
      await screen.findByText("Moving Fleet pilot was cancelled. It's back in New, position 1 of 2."),
    ).toBeInTheDocument();
    expect(cardsIn("new")).toEqual(["Fleet pilot", "Clinic renewal"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("saves nothing when a card is dropped where it was", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({ "/api/pipeline": { body: pipeline } });
    renderBoard();

    await pickUp(user, "Clinic renewal");
    await user.keyboard("[Space]");

    expect(await screen.findByText("Clinic renewal dropped in New, position 2 of 2.")).toBeInTheDocument();
    expect(cardsIn("new")).toEqual(["Fleet pilot", "Clinic renewal"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("Board: moves that overlap or come back", () => {
  it("saves nothing when a card is moved away and back again", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({ "/api/pipeline": { body: pipeline } });
    renderBoard();

    await pickUp(user, "Fleet pilot");
    await user.keyboard("[ArrowDown]");
    expect(await screen.findByText("Fleet pilot is in New, position 2 of 2.")).toBeInTheDocument();
    await user.keyboard("[ArrowUp]");
    // Back over its own place: nothing new to say until it's dropped.
    expect(screen.getByText("Fleet pilot is in New, position 2 of 2.")).toBeInTheDocument();
    expect(screen.queryByText("Fleet pilot is in New, position 1 of 2.")).not.toBeInTheDocument();
    await user.keyboard("[Space]");

    expect(await screen.findByText("Fleet pilot dropped in New, position 1 of 2.")).toBeInTheDocument();
    expect(cardsIn("new")).toEqual(["Fleet pilot", "Clinic renewal"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("puts back only the card whose move failed, and reloads the board once no move is still saving", async () => {
    const user = userEvent.setup();
    let release!: () => void;
    const firstSaved = new Promise<void>((resolve) => (release = resolve));
    const afterFirstMove = makePipeline([renewal, { ...fleet, stage: "qualified", probability: 25 }, expansion]);
    let reads = 0;
    const fetchMock = mockApi({
      "/api/pipeline": () => ({ body: ++reads === 1 ? pipeline : afterFirstMove }),
      "POST /api/deals/1/move": moved("qualified", { probability: 25 }, { new: [2], qualified: [1, 3] }),
      "POST /api/deals/2/move": { status: 500, body: { detail: "Something went wrong. Try again." } },
    });
    const answer = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (input, init) => {
      if (input === "/api/deals/1/move") await firstSaved;
      return answer(input, init);
    });
    renderBoard();

    await pickUp(user, "Fleet pilot");
    await user.keyboard("[ArrowRight]");
    await user.keyboard("[Space]");
    await waitFor(() => expect(cardsIn("qualified")).toEqual(["Fleet pilot", "Warehouse expansion"]));

    card("Clinic renewal").focus();
    await user.keyboard("[Space]");
    await user.keyboard("[ArrowRight]");
    await user.keyboard("[Space]");

    expect(await screen.findByText("Couldn't move Clinic renewal, so it's back where it was.")).toBeInTheDocument();
    expect(cardsIn("new")).toEqual(["Clinic renewal"]);
    expect(cardsIn("qualified")).toEqual(["Fleet pilot", "Warehouse expansion"]);
    expect(reads).toBe(1);

    release();
    await waitFor(() => expect(reads).toBe(2));
    expect(cardsIn("qualified")).toEqual(["Fleet pilot", "Warehouse expansion"]);
    expect(cardsIn("new")).toEqual(["Clinic renewal"]);
  });
});

describe("Board: pointer moves (P2, P5)", () => {
  it("drags a card with the pointer into another column", async () => {
    const fetchMock = mockApi({
      "/api/pipeline": { body: pipeline },
      "POST /api/deals/1/move": moved("qualified", { probability: 25 }, { new: [2], qualified: [3, 1] }),
    });
    renderBoard();
    const fleetCard = await screen.findByRole("button", { name: /Fleet pilot/ });

    const pointer = { isPrimary: true, button: 0, pointerId: 1 };
    fireEvent.pointerDown(fleetCard, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(document, { ...pointer, clientX: 110, clientY: 100 });
    // Over the right-hand column, lower than the card already there.
    fireEvent.pointerMove(document, { ...pointer, clientX: 400, clientY: 130 });
    expect(await screen.findByText(/Fleet pilot is in Qualified/)).toBeInTheDocument();
    fireEvent.pointerUp(document, { ...pointer, clientX: 400, clientY: 130 });

    await waitFor(() => expect(cardsIn("qualified")).toEqual(["Warehouse expansion", "Fleet pilot"]));
    const [, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "POST")!;
    expect(JSON.parse(String(init?.body))).toMatchObject({ stage: "qualified" });
    expect(screen.getByLabelText("Address")).toHaveTextContent("/pipeline");
  });
});

describe("dropPlace", () => {
  const board = pipeline.columns;

  it("is where the card is when it isn't over anything, or over something unknown", () => {
    expect(dropPlace(board, 2, null)).toEqual({ stage: "new", index: 1 });
    expect(dropPlace(board, 2, 99)).toEqual({ stage: "new", index: 1 });
  });

  it("is the end of another column, or the place of the card it's over there", () => {
    expect(dropPlace(board, 1, "column-qualified")).toEqual({ stage: "qualified", index: 1 });
    expect(dropPlace(board, 1, 3)).toEqual({ stage: "qualified", index: 0 });
  });

  it("is the place of the card it's over in its own column", () => {
    expect(dropPlace(board, 1, 2)).toEqual({ stage: "new", index: 1 });
    expect(dropPlace(board, 1, "column-new")).toEqual({ stage: "new", index: 0 });
  });

  it("is nowhere for a card that isn't on the board", () => {
    expect(dropPlace(board, 99, "column-new")).toBeNull();
  });
});
