// Registers what the assistant can do on this page. agent-manifest.json loads this module
// through "actions.module", and each name in "actions.agentTools" becomes a model tool
// called website_<name>.
//
// Nothing here knows the rules: each action calls the running page (App.page), as the
// page's own form does. js/app.js is imported by the URL index.html uses, so there is
// only one page state.
import { App } from "./js/app.js";
import { PLAN_FILTER } from "./js/plan-filter.js";

/**
 * Describes the tiffin service's operations as actions the agents can call. The runtime
 * checks the arguments against inputSchema before execute runs, and asks the visitor
 * first when the effect is "irreversible".
 */
class SiteActions {
  /**
   * Register every action with the runtime.
   *
   * :param actions: the runtime's registry, with a register(definition) method
   */
  static registerActions(actions) {
    actions.register(SiteActions.infoAction());
    actions.register(SiteActions.plansAction());
    actions.register(SiteActions.trialAction());
  }

  /**
   * Describe the read of everything but the plans.
   *
   * :return: the action definition
   */
  static infoAction() {
    return {
      name: "get_tiffin_info",
      description: "Read this tiffin service's name, web page link, kitchen address, city, the areas it delivers to, contact details, delivery times and fee, the week's veg and non-veg menu for lunch and dinner, how skipping, festivals, plan changes and payment work, today's date, the trial's length and next start dates, and the latest trial started in this tab. Plans and prices are in website_show_plans. Call it again in each turn that needs it.",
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
   * Describe the read of the plans.
   *
   * :return: the action definition
   */
  static plansAction() {
    return {
      name: "show_plans",
      description: "List the monthly plans that fit a diet, a budget and a number of meals a day, each with its price a month, meals, and the cost of the short trial. With no arguments it lists every plan. Changes nothing. Returns a note when no plan matches. The plans' prices are for six days a week with no Sunday meals.",
      effect: "read",
      inputSchema: PLAN_FILTER,
      execute: (args) => App.page.showPlans(args),
    };
  }

  /**
   * Describe the trial request, which the visitor must confirm.
   *
   * :return: the action definition
   */
  static trialAction() {
    const { plans } = App.page.data;
    return {
      name: "start_trial",
      description: "Start a short trial of a plan. First ask the visitor for any missing plan, start date, name, mobile number, area or delivery address; never choose for them. Read website_get_tiffin_info for the start dates and the areas it delivers to. The browser asks the visitor to confirm. It is paid on the first delivery and does not start a monthly plan. Returns the trial with its code and cost, or ok false with the service's reason, for example when the area is not served.",
      // The visitor cannot undo it on the page, so the runtime opens a dialog first.
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["planId", "startDate", "name", "phone", "area", "address"],
        properties: {
          planId: {
            type: "string",
            enum: plans.map((plan) => plan.id),
            description: "Plan id from website_show_plans.",
          },
          startDate: {
            type: "string",
            format: "date",
            description: "The day the trial starts, YYYY-MM-DD.",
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
          area: {
            type: "string",
            maxLength: 60,
            description: "The area of the delivery address, as the visitor gave it.",
          },
          address: {
            type: "string",
            maxLength: 150,
            description: "The building and flat to deliver to, as the visitor gave it.",
          },
          note: {
            type: "string",
            maxLength: 300,
            description: "Anything the visitor wants the kitchen to know. Optional.",
          },
        },
      },
      execute: (args) => App.page.startTrial(args),
    };
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
