import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isMarketStoreExcluded,
  readDealAlertDestinations,
  readExcludedMarketFilters,
} from "../market-vocabulary";

describe("readDealAlertDestinations", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("defaults to both destinations when unset", () => {
    expect(readDealAlertDestinations({})).toEqual([
      "discord-dm",
      "root-alert",
    ]);
  });

  it("parses a comma-separated list and trims whitespace", () => {
    expect(
      readDealAlertDestinations({ DEAL_ALERT_DM_DESTINATION: "root-alert" })
    ).toEqual(["root-alert"]);

    expect(
      readDealAlertDestinations({
        DEAL_ALERT_DM_DESTINATION: " discord-dm , root-alert ",
      })
    ).toEqual(["discord-dm", "root-alert"]);
  });

  it("warns and falls back to Discord when only unknown values are given", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(
      readDealAlertDestinations({ DEAL_ALERT_DM_DESTINATION: "bogus" })
    ).toEqual(["discord-dm"]);
    expect(warn).toHaveBeenCalled();
  });

  it("keeps known destinations while warning about unknown ones", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(
      readDealAlertDestinations({
        DEAL_ALERT_DM_DESTINATION: "root-alert,bogus",
      })
    ).toEqual(["root-alert"]);
    expect(warn).toHaveBeenCalled();
  });
});

describe("readExcludedMarketFilters & isMarketStoreExcluded", () => {
  it("returns empty sets when unset", () => {
    const filters = readExcludedMarketFilters({});
    expect(filters.platforms.size).toBe(0);
    expect(filters.storeIds.size).toBe(0);
    expect(isMarketStoreExcluded({ id: "brandao", platform: "liga_store" }, filters)).toBe(false);
  });

  it("matches excluded platforms and store IDs case-insensitively", () => {
    const filters = readExcludedMarketFilters({
      EXCLUDED_PLATFORMS: " LIGA_STORE , ",
      EXCLUDED_STORES: "LootCards",
    });

    expect(isMarketStoreExcluded({ id: "brandao", platform: "liga_store" }, filters)).toBe(true);
    expect(isMarketStoreExcluded({ id: "lootcards", platform: "lootcards" }, filters)).toBe(true);
    expect(isMarketStoreExcluded({ id: "myp", platform: "myp" }, filters)).toBe(false);
  });
});
