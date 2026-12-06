import { setTimeout as delay } from "node:timers/promises";

import { startLogging, stopLogging } from "../src/logger";
import { setState } from "../src/state";
import { subscribersAsync } from "../src/subscriptions";
import { clearStateThenResolve, incrementCount } from "./helpers";

const logTransition = async (before, after, selector) => {
  const logger = jest.fn();
  setState("", before);
  await delay(0);
  startLogging(selector, logger);
  setState("", after);
  await delay(0);
  return logger;
};

describe("startLogging()", () => {
  beforeEach(() => clearStateThenResolve());

  afterEach(() => {
    stopLogging();
  });

  describe("when called without arguments", () => {
    it("should subscribe to state changes", () => {
      const initialCount = subscribersAsync.size;

      startLogging();

      expect(subscribersAsync.size).toBe(initialCount + 1);
    });
  });

  describe("when called twice", () => {
    it("should not create duplicate subscriptions", () => {
      const initialCount = subscribersAsync.size;

      startLogging();
      startLogging();

      expect(subscribersAsync.size).toBe(initialCount + 1);
    });
  });

  describe("when called with a custom logger", () => {
    it("should call the custom logger on state change", (done) => {
      const customLogger = jest.fn();

      startLogging(undefined, customLogger);
      incrementCount();

      setTimeout(() => {
        expect(customLogger).toHaveBeenCalled();
        expect(customLogger).toHaveBeenCalledWith(
          expect.objectContaining({
            count: expect.objectContaining({
              changeType: "New",
              from: undefined,
              to: 1,
            }),
          }),
          ["changeType", "from", "to"],
        );
        done();
      });
    });
  });

  it("reports each appended and removed array item at its own index", async () => {
    const logger = await logTransition(
      { added: ["first"], removed: ["first", "second", "third"] },
      { added: ["first", "second", "third"], removed: ["first"] },
    );

    expect(logger).toHaveBeenCalledWith(
      {
        "added,1": {
          changeType: "Array changed",
          from: undefined,
          to: "second",
        },
        "added,2": {
          changeType: "Array changed",
          from: undefined,
          to: "third",
        },
        "removed,1": {
          changeType: "Array changed",
          from: "second",
          to: undefined,
        },
        "removed,2": {
          changeType: "Array changed",
          from: "third",
          to: undefined,
        },
      },
      ["changeType", "from", "to"],
    );
  });

  it.each([
    { key: "count", selector: "count" },
    { key: "value", selector: (state) => state.count },
  ])(
    "uses $key as the row key for a scalar selector",
    async ({ key, selector }) => {
      const logger = await logTransition({ count: 0 }, { count: 1 }, selector);

      expect(logger).toHaveBeenCalledWith(
        { [key]: { changeType: "Changed", from: 0, to: 1 } },
        ["changeType", "from", "to"],
      );
    },
  );

  it("preserves nested keys and compares Date and RegExp values", async () => {
    const firstDate = new Date("2025-01-01");
    const secondDate = new Date("2025-01-02");
    const logger = await logTransition(
      { date: firstDate.toISOString(), removed: 1 },
      { added: 2, date: secondDate.toISOString() },
      (state) => ({
        nested: { ...state, date: new Date(state.date), unchanged: /sample/i },
      }),
    );

    expect(logger).toHaveBeenCalledWith(
      {
        "nested,added": { changeType: "New", from: undefined, to: 2 },
        "nested,date": {
          changeType: "Changed",
          from: firstDate,
          to: secondDate,
        },
        "nested,removed": { changeType: "Deleted", from: 1, to: undefined },
      },
      ["changeType", "from", "to"],
    );
  });

  describe("when called with a selector", () => {
    it("should only log changes matching the selector", (done) => {
      const customLogger = jest.fn();

      startLogging("count", customLogger);
      incrementCount();

      setTimeout(() => {
        expect(customLogger).toHaveBeenCalled();
        done();
      });
    });
  });
});

describe("stopLogging()", () => {
  beforeEach(() => clearStateThenResolve());

  describe("when called after startLogging", () => {
    it("should unsubscribe from state changes", () => {
      startLogging();
      const countAfterStart = subscribersAsync.size;

      stopLogging();

      expect(subscribersAsync.size).toBe(countAfterStart - 1);
    });
  });

  describe("when called without prior startLogging", () => {
    it("should not throw an error", () => {
      expect(() => stopLogging()).not.toThrow();
    });
  });

  describe("when called twice", () => {
    it("should not throw an error", () => {
      startLogging();

      expect(() => {
        stopLogging();
        stopLogging();
      }).not.toThrow();
    });
  });

  describe("when called after stopLogging", () => {
    it("should not call the logger on subsequent state changes", (done) => {
      const customLogger = jest.fn();

      startLogging(undefined, customLogger);
      stopLogging();
      incrementCount();

      setTimeout(() => {
        expect(customLogger).not.toHaveBeenCalled();
        done();
      });
    });
  });
});
