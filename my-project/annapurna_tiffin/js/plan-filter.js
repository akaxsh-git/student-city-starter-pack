/**
 * The input of the show_plans action, written once. The page (site-actions.js) and the
 * bridge for other agent sites (bridge/bridge-actions.js) both use it, because the
 * network's instructions must fit both.
 */
export const PLAN_FILTER = {
  type: "object",
  additionalProperties: false,
  properties: {
    diet: {
      type: "string",
      enum: ["veg", "non-veg"],
      description: "The student's diet. Leave out for both.",
    },
    maxPrice: {
      type: "integer",
      minimum: 1,
      maximum: 1000000,
      description: "The most the student will pay, in rupees a month. Leave out for any.",
    },
    mealsPerDay: {
      type: "integer",
      minimum: 1,
      maximum: 2,
      description: "1 for lunch only or dinner only, 2 for lunch and dinner. Leave out for any.",
    },
  },
};
