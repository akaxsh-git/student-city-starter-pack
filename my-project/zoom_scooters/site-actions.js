// Registers what the assistant can do on this page. agent-manifest.json loads this module
// through "actions.module", and each name in "actions.agentTools" becomes a model tool
// called website_<name>.
//
// Nothing here knows the rules: each action calls the running page (App.page), as the
// page's own form does. js/app.js is imported by the URL index.html uses, so there is
// only one page state.
import { App } from "./js/app.js";
import { SCOOTER_FILTER } from "./js/scooter-filter.js";

/**
 * Describes the shop's operations as actions the agents can call. The runtime checks the
 * arguments against inputSchema before execute runs, and asks the visitor first when the
 * effect is "irreversible".
 */
class SiteActions {
  /**
   * Register every action with the runtime.
   *
   * :param actions: the runtime's registry, with a register(definition) method
   */
  static registerActions(actions) {
    actions.register(SiteActions.infoAction());
    actions.register(SiteActions.scootersAction());
    actions.register(SiteActions.pickupAction());
  }

  /**
   * Describe the read of everything but the scooters.
   *
   * :return: the action definition
   */
  static infoAction() {
    return {
      name: "get_scooter_info",
      description: "Read this shop's name, web page link, address, city, contact details, the documents to bring, what the rent includes, deposit, fuel rule, how many months can be rented, the rules, today's date, pickup days, time slots and next pickup dates, and the latest pickup booked in this tab. Scooters and prices are in website_show_scooters. Call it again in each turn that needs it.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.info(),
    };
  }

  /**
   * Describe the read of the scooters.
   *
   * :return: the action definition
   */
  static scootersAction() {
    return {
      name: "show_scooters",
      description: "List the scooters that fit a kind and a budget, each with its rent a month, how many are free, kilometres included, extra kilometre rate, deposit and what to pay on pickup. Scooters with free 0 cannot be booked. With no arguments it lists every scooter. Changes nothing. Returns a note when none that is free matches.",
      effect: "read",
      inputSchema: SCOOTER_FILTER,
      execute: (args) => App.page.showScooters(args),
    };
  }

  /**
   * Describe the pickup booking, which the visitor must confirm.
   *
   * :return: the action definition
   */
  static pickupAction() {
    const { scooters, months, pickup } = App.page.data;
    return {
      name: "book_pickup",
      description: "Book a time to pick up a rented scooter at the shop. First ask the visitor for any missing scooter, number of months, date, time slot, name or mobile number, and ask whether they hold a valid two-wheeler driving licence; never choose or assume any of these for them. Read website_get_scooter_info for the pickup dates. The browser asks the visitor to confirm. Nothing is paid online: they pay the first month and the deposit at the shop. Returns the booking with its code, or ok false with the shop's reason, for example when they have no licence.",
      // The visitor cannot undo it on the page, so the runtime opens a dialog first.
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["scooterId", "months", "date", "slot", "name", "phone", "hasLicence"],
        properties: {
          scooterId: {
            type: "string",
            enum: scooters.map((scooter) => scooter.id),
            description: "Scooter id from website_show_scooters.",
          },
          months: {
            type: "integer",
            minimum: 0,
            maximum: 100,
            description: `How many months the visitor wants to rent for, from ${months.min} to ${months.max}.`,
          },
          date: {
            type: "string",
            format: "date",
            description: "The pickup date, YYYY-MM-DD.",
          },
          slot: {
            type: "string",
            enum: [...pickup.slots],
            description: "The time slot the visitor chose.",
          },
          name: {
            type: "string",
            maxLength: 60,
            description: "The name the visitor gave.",
          },
          phone: {
            type: "string",
            maxLength: 20,
            description: "The Indian mobile number the visitor gave.",
          },
          hasLicence: {
            type: "boolean",
            description: "True only if the visitor said they hold a valid two-wheeler driving licence.",
          },
          note: {
            type: "string",
            maxLength: 300,
            description: "Anything the visitor wants the shop to know. Optional.",
          },
        },
      },
      execute: (args) => App.page.bookPickup(args),
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
