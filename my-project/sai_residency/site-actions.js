// Registers what the assistant can do on this page. agent-manifest.json loads this module
// through "actions.module", and each name in "actions.agentTools" becomes a model tool
// called website_<name>.
//
// Nothing here knows the rules: each action calls the running page (App.page), as the
// page's own form does. js/app.js is imported by the URL index.html uses, so there is
// only one page state.
import { App } from "./js/app.js";
import { ROOM_FILTER } from "./js/room-filter.js";

/**
 * Describes the PG's operations as actions the agents can call. The runtime checks the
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
    actions.register(SiteActions.roomsAction());
    actions.register(SiteActions.visitAction());
  }

  /**
   * Describe the read of everything but the rooms.
   *
   * :return: the action definition
   */
  static infoAction() {
    return {
      name: "get_pg_info",
      description: "Read this PG's name, web page link, address, area, city, who it is open to, contact details, nearby colleges with distances, what the rent includes, deposit, electricity, notice period, food, parking, house rules, today's date, visiting days, time slots and next visiting dates, and the latest visit requested in this tab. Rooms and rent are in website_show_rooms. Call it again in each turn that needs it.",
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
   * Describe the read of the rooms.
   *
   * :return: the action definition
   */
  static roomsAction() {
    return {
      name: "show_rooms",
      description: "List the rooms that fit a budget and a kind of sharing, each with its rent, free beds, features, deposit and what to pay on moving in. Full rooms are listed with bedsFree 0. With no arguments it lists every room. Changes nothing. Returns a note when no matching room has a free bed.",
      effect: "read",
      inputSchema: ROOM_FILTER,
      execute: (args) => App.page.showRooms(args),
    };
  }

  /**
   * Describe the visit request, which the visitor must confirm.
   *
   * :return: the action definition
   */
  static visitAction() {
    const { rooms, visits } = App.page.data;
    return {
      name: "request_visit",
      description: "Request a visit to see a room. First ask the visitor for any missing room, date, time slot, name or mobile number; never choose for them. Read website_get_pg_info for the visiting dates. The browser asks the visitor to confirm. It does not book a bed. Returns the visit with its code, or ok false with the PG's reason.",
      // The visitor cannot undo it on the page, so the runtime opens a dialog first.
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["roomId", "date", "slot", "name", "phone"],
        properties: {
          roomId: {
            type: "string",
            enum: rooms.map((room) => room.id),
            description: "Room id from website_show_rooms.",
          },
          date: {
            type: "string",
            format: "date",
            description: "The visit date, YYYY-MM-DD.",
          },
          slot: {
            type: "string",
            enum: [...visits.slots],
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
          college: {
            type: "string",
            maxLength: 80,
            description: "The visitor's college, if they gave it.",
          },
          note: {
            type: "string",
            maxLength: 300,
            description: "Anything the visitor wants the PG to know. Optional.",
          },
        },
      },
      execute: (args) => App.page.requestVisit(args),
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
