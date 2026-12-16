// The starter pack's actions. Each is a read, so the assistant never changes anything
// here: visits, trials and pickups are confirmed on each provider's own page.
import { App } from "./js/app.js";
import { Costs } from "./js/hub.js";

/** Describes what the assistant can read on this page. */
class SiteActions {
  /**
   * Register every action with the runtime.
   *
   * :param actions: the runtime's registry, with a register(definition) method
   */
  static registerActions(actions) {
    actions.register({
      name: "get_profile",
      description: "Read what the student typed in the page's form: city, college, monthly budget in rupees and veg or non-veg. notFilledIn lists what is empty: ask the student for it in chat. Call it again in each turn that needs it.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.profileForAgent(),
    });
    actions.register({
      name: "get_directory",
      description: "List the providers in one city, by kind (pg, tiffin, scooter), each with its name, area, web page link and the tool name that asks it. With no city, it uses the city in the page's form. Returns ok false with the cities it has when the city is not listed, and lists the kinds that have no provider there. Ask only providers it lists.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: { city: { type: "string", maxLength: 60, description: "A city name. Optional." } },
      },
      execute: (args) => App.page.directoryFor(args.city),
    });
    actions.register({
      name: "total_cost",
      description: "Add up the options the student is comparing: the monthly total, the one-time total (such as deposits), the first month's total and, with a budget, whether the monthly total is within it. Use it for every total; never add up amounts yourself. Amounts are rupees, taken from what the providers told you.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["items"],
        properties: {
          budget: { type: "integer", minimum: 1, description: "The student's monthly budget in rupees, if known." },
          items: {
            type: "array",
            minItems: 1,
            maxItems: 6,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["label", "monthly"],
              properties: {
                label: { type: "string", maxLength: 80, description: "What it is, such as 'Sharma PG, double room'." },
                monthly: { type: "integer", minimum: 0, description: "Rupees a month." },
                oneTime: { type: "integer", minimum: 0, description: "One-time rupees, such as a deposit. Optional." },
              },
            },
          },
        },
      },
      execute: (args) => Costs.total(args),
    });
  }
}

export const registerActions = SiteActions.registerActions;
