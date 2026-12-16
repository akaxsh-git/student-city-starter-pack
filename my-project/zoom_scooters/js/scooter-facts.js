import { Calendar } from "./calendar.js";

/**
 * Turns the shop's data into the answers the page and the assistant give: plain JSON,
 * with money and dates written the way the page shows them.
 *
 * Nothing here touches the page, so the bridge for other agent sites uses it too.
 */
export class ScooterFacts {
  /** The address of this shop's page, for links. */
  static PAGE = new URL("../index.html", import.meta.url).href;

  /**
   * Write an amount in rupees with Indian commas, such as "₹1,25,000".
   *
   * :param amount: whole rupees
   * :return: the text
   */
  static rupees(amount) {
    return `₹${amount.toLocaleString("en-IN")}`;
  }

  /**
   * Describe the shop: everything except the scooters, which scooters() gives.
   *
   * :param data: the shop's data
   * :param pickupDates: the dates a pickup can be booked for, from PickupBook
   * :return: the facts as plain JSON
   */
  static info(data, pickupDates) {
    return {
      name: data.name,
      website: ScooterFacts.PAGE,
      about: data.about,
      shop: `${data.address}, ${data.area}, ${data.city}`,
      city: data.city,
      area: data.area,
      contact: data.contact,
      documentsToBring: data.documents,
      includedInRent: data.includedInRent,
      deposit: `${ScooterFacts.rupees(data.deposit)}, refundable`,
      fuel: data.fuel,
      rentalMonths: data.months,
      rules: data.rules,
      today: ScooterFacts.day(Calendar.today()),
      pickup: {
        days: data.pickup.days,
        slots: data.pickup.slots,
        nextDates: pickupDates.slice(0, 8).map(ScooterFacts.day),
        lastDate: ScooterFacts.day(pickupDates.at(-1)),
      },
    };
  }

  /**
   * List the scooters that fit a kind and a budget.
   *
   * :param data: the shop's data
   * :param filter: optional kind ("petrol" or "electric") and maxPrice in rupees a month
   * :return: the matching scooters, and a note when none of them is free
   */
  static scooters(data, filter = {}) {
    const fits = (scooter) => (!filter.kind || scooter.kind === filter.kind)
      && (!filter.maxPrice || scooter.pricePerMonth <= filter.maxPrice);
    const scooters = data.scooters.filter(fits).map((scooter) => ScooterFacts.scooter(data, scooter));
    const result = {
      shop: data.name,
      city: data.city,
      scooters: scooters,
    };
    if (!scooters.some((scooter) => scooter.free > 0)) {
      const open = data.scooters
        .filter((scooter) => scooter.free > 0 && (!filter.kind || scooter.kind === filter.kind))
        .sort((a, b) => a.pricePerMonth - b.pricePerMonth);
      result.note = open.length
        ? `None free matches. The cheapest free ${filter.kind ? `${filter.kind} ` : ""}scooter is the ${open[0].name} at ${ScooterFacts.rupees(open[0].pricePerMonth)} a month.`
        : "No scooter is free right now.";
    }
    return result;
  }

  /**
   * Describe one scooter with what a student pays.
   *
   * :param data: the shop's data
   * :param scooter: the scooter from the data
   * :return: the scooter as plain JSON
   */
  static scooter(data, scooter) {
    const first = scooter.pricePerMonth + data.deposit;
    return {
      id: scooter.id,
      name: scooter.name,
      kind: scooter.kind,
      free: scooter.free,
      features: scooter.features,
      pricePerMonth: ScooterFacts.rupees(scooter.pricePerMonth),
      // The plain number too, so a student's agent can add it to other costs.
      priceRupees: scooter.pricePerMonth,
      includedKm: `${scooter.includedKm} km a month`,
      extraKm: `${ScooterFacts.rupees(scooter.extraKmRate)} for each extra km`,
      deposit: ScooterFacts.rupees(data.deposit),
      payOnPickup: ScooterFacts.rupees(first),
      payOnPickupRupees: first,
    };
  }

  /**
   * Give a date in the form the actions take and in words. The model has no calendar.
   *
   * :param iso: the date as "YYYY-MM-DD"
   * :return: both forms
   */
  static day(iso) {
    return {
      date: iso,
      label: Calendar.format(iso),
    };
  }
}
