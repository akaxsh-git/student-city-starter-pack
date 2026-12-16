// The reads this PG shares with other agent sites, such as a student's starter pack.
// They run in a hidden frame on this PG's own address, where there is no page, so they
// use the data file directly. Names and inputs match site-actions.js, so the network's
// instructions fit both.
//
// "shareReadsWith" in pg-data.json lists the sites allowed to call them. They return only
// what the public page shows. Requesting a visit is not shared: it stays on this page.
import { PgData } from "../js/pg-data.js";
import { PgFacts } from "../js/pg-facts.js";
import { ROOM_FILTER } from "../js/room-filter.js";
import { VisitBook } from "../js/visit-book.js";

/**
 * Shares the PG's facts and its rooms with the sites the PG lists.
 */
class BridgeActions {
  /**
   * Register the shared reads.
   *
   * :param actions: the bridge's registry, with a register(definition) method
   */
  static async registerActions(actions) {
    const data = await PgData.load();
    const shared = {
      effect: "read",
      availability: "bridge",
      callerOrigins: data.shareReadsWith,
    };
    actions.register({
      ...shared,
      name: "get_pg_info",
      description: "Read this PG's name, web page link, address, area, city, who it is open to, contact details, nearby colleges with distances, what the rent includes, deposit, electricity, notice period, food, parking, house rules, today's date, visiting days, time slots and next visiting dates. Rooms and rent are in website_show_rooms.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => PgFacts.info(data, new VisitBook(data).openDates()),
    });
    actions.register({
      ...shared,
      name: "show_rooms",
      description: "List the rooms that fit a budget and a kind of sharing, each with its rent, free beds, features, deposit and what to pay on moving in. Full rooms are listed with bedsFree 0. With no arguments it lists every room. Returns a note when no matching room has a free bed.",
      inputSchema: ROOM_FILTER,
      execute: (args) => PgFacts.rooms(data, args),
    });
  }
}

export const registerActions = BridgeActions.registerActions;
