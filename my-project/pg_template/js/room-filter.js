/**
 * The input of the show_rooms action, written once. The page (site-actions.js) and the
 * bridge for other agent sites (bridge/bridge-actions.js) both use it, because the
 * network's instructions must fit both.
 */
export const ROOM_FILTER = {
  type: "object",
  additionalProperties: false,
  properties: {
    maxRent: {
      type: "integer",
      minimum: 1,
      maximum: 1000000,
      description: "The most rent the visitor will pay, in rupees a month. Leave out for any.",
    },
    sharing: {
      type: "integer",
      minimum: 1,
      maximum: 20,
      description: "How many people share the room: 1 for a single room. Leave out for any.",
    },
  },
};
