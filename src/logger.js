import { isEqual, isPlainObject } from "lodash-es";

import { subscribe, unsubscribe } from "./subscriptions";

let subscription;

const createDiffLogger = (logger, selector) => (state, prevState) => {
  const rootKey = typeof selector === "string" ? selector : "value";
  const rows = [];
  const ancestors = new WeakSet();

  const addRow = (key, changeType, from, to) => {
    rows.push([key, { changeType, from, to }]);
  };

  const visit = (path, from, to) => {
    if (Object.is(from, to)) {
      return;
    }

    const arrays = Array.isArray(from) && Array.isArray(to);
    if (
      !ancestors.has(from) &&
      (arrays || (isPlainObject(from) && isPlainObject(to)))
    ) {
      ancestors.add(from);
      const keys = arrays
        ? (from.length >= to.length ? from : to).keys()
        : new Set([...Object.keys(from), ...Object.keys(to)]);

      for (const key of keys) {
        const childPath = path === undefined ? String(key) : `${path},${key}`;
        const hadKey = arrays ? key < from.length : Object.hasOwn(from, key);
        const hasKey = arrays ? key < to.length : Object.hasOwn(to, key);

        if (hadKey && hasKey) {
          visit(childPath, from[key], to[key]);
        } else {
          const changeType = arrays
            ? "Array changed"
            : hadKey
              ? "Deleted"
              : "New";
          addRow(
            childPath,
            changeType,
            hadKey ? from[key] : undefined,
            hasKey ? to[key] : undefined,
          );
        }
      }

      ancestors.delete(from);
    } else if (!isEqual(from, to)) {
      addRow(path ?? rootKey, "Changed", from, to);
    }
  };

  visit(undefined, prevState, state);
  if (rows.length) {
    logger(Object.fromEntries(rows), ["changeType", "from", "to"]);
  }
};

export const startLogging = (selector, logger) => {
  if (subscription) {
    // Logger has already started.
    return;
  }

  subscription = subscribe(
    createDiffLogger(logger || console.table, selector),
    selector,
  );
};

export const stopLogging = () => {
  if (!subscription) {
    return;
  }
  unsubscribe(subscription);
  subscription = null;
};
