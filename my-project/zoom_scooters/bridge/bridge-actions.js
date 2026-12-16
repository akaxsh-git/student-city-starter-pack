// The reads this scooter shop shares with other agent sites, such as a student's starter
// pack. They run in a hidden frame on this shop's own address, where there is no page, so
// they use the data file directly. Names and inputs match site-actions.js, so the
// network's instructions fit both.
//
// "shareReadsWith" in scooter-data.json lists the sites allowed to call them. They return
// only what the public page shows. Booking a pickup is not shared: it stays on this page.
import { PickupBook } from "../js/pickup-book.js";
import { SCOOTER_FILTER } from "../js/scooter-filter.js";
import { ScooterData } from "../js/scooter-data.js";
import { ScooterFacts } from "../js/scooter-facts.js";

/**
 * Shares the shop's facts and its scooters with the sites the data file lists.
 */
class BridgeActions {
  /**
   * Register the shared reads.
   *
   * :param actions: the bridge's registry, with a register(definition) method
   */
  static async registerActions(actions) {
    const data = await ScooterData.load();
    const shared = {
      effect: "read",
      availability: "bridge",
      callerOrigins: data.shareReadsWith,
    };
    actions.register({
      ...shared,
      name: "get_scooter_info",
      description: "Read this shop's name, web page link, address, city, contact details, the documents to bring, what the rent includes, deposit, fuel rule, how many months can be rented, the rules, today's date, pickup days, time slots and next pickup dates. Scooters and prices are in website_show_scooters.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => ScooterFacts.info(data, new PickupBook(data).openDates()),
    });
    actions.register({
      ...shared,
      name: "show_scooters",
      description: "List the scooters that fit a kind and a budget, each with its rent a month, how many are free, kilometres included, extra kilometre rate, deposit and what to pay on pickup. Scooters with free 0 cannot be booked. With no arguments it lists every scooter. Returns a note when none that is free matches.",
      inputSchema: SCOOTER_FILTER,
      execute: (args) => ScooterFacts.scooters(data, args),
    });
  }
}

export const registerActions = BridgeActions.registerActions;
