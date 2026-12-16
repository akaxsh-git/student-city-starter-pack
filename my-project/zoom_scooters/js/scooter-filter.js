/**
 * The input of the show_scooters action, written once. The page (site-actions.js) and the
 * bridge for other agent sites (bridge/bridge-actions.js) both use it, because the
 * network's instructions must fit both.
 */
export const SCOOTER_FILTER = {
  type: "object",
  additionalProperties: false,
  properties: {
    kind: {
      type: "string",
      enum: ["petrol", "electric"],
      description: "The kind of scooter the student wants. Leave out for both.",
    },
    maxPrice: {
      type: "integer",
      minimum: 1,
      maximum: 1000000,
      description: "The most rent the student will pay, in rupees a month. Leave out for any.",
    },
  },
};
