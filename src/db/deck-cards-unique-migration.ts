import { client } from "./index";

export const DECK_CARDS_UNIQUE_INDEX = "deck_cards_deck_zone_card_idx";

/**
 * Merges duplicate (deck, zone, card) rows by summing their quantities, then
 * adds the unique index that keeps one row per card per zone. Runs once: it
 * does nothing when the index already exists.
 */
export async function migrateDeckCardsUniqueZone(customClient: typeof client): Promise<void> {
  try {
    const existing = await customClient.execute({
      sql: "SELECT name FROM sqlite_master WHERE type = 'index' AND name = ?;",
      args: [DECK_CARDS_UNIQUE_INDEX],
    });
    if (existing.rows.length > 0) return;

    await customClient.execute(
      [
        "UPDATE `deck_cards` SET `quantity` = (",
        "  SELECT SUM(d2.`quantity`) FROM `deck_cards` d2",
        "  WHERE d2.`deck_id` = `deck_cards`.`deck_id` AND d2.`zone` = `deck_cards`.`zone` AND d2.`card_slug` = `deck_cards`.`card_slug`",
        ") WHERE `id` IN (",
        "  SELECT MIN(`id`) FROM `deck_cards` GROUP BY `deck_id`, `zone`, `card_slug` HAVING COUNT(*) > 1",
        ");",
      ].join("\n")
    );
    await customClient.execute(
      "DELETE FROM `deck_cards` WHERE `id` NOT IN (SELECT MIN(`id`) FROM `deck_cards` GROUP BY `deck_id`, `zone`, `card_slug`);"
    );
    await customClient.execute(
      `CREATE UNIQUE INDEX IF NOT EXISTS \`${DECK_CARDS_UNIQUE_INDEX}\` ON \`deck_cards\` (\`deck_id\`, \`zone\`, \`card_slug\`);`
    );
  } catch (err) {
    console.warn(
      "[migrations] Could not add the unique deck card index:",
      err instanceof Error ? err.message : err
    );
  }
}
