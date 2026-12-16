import { Calendar } from "./calendar.js";

/**
 * Turns the PG's data into the answers the page and the assistant give: plain JSON, with
 * money and dates written the way the page shows them.
 *
 * Nothing here touches the page, so the bridge for other agent sites uses it too.
 */
export class PgFacts {
  /** The address of this PG's page, for links. */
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
   * Describe the PG: everything except its rooms, which rooms() gives.
   *
   * :param data: the PG's data
   * :param visitDates: the dates a visit can be requested for, from VisitBook
   * :return: the facts as plain JSON
   */
  static info(data, visitDates) {
    return {
      name: data.name,
      website: PgFacts.PAGE,
      about: data.about,
      openTo: data.openTo,
      address: `${data.address}, ${data.area}, ${data.city}`,
      area: data.area,
      city: data.city,
      contact: data.contact,
      nearbyColleges: data.nearbyColleges,
      includedInRent: data.includedInRent,
      deposit: `${data.costs.depositMonths} months' rent`,
      electricity: data.costs.electricity,
      noticeToLeave: `${data.costs.noticeDays} days`,
      food: data.food,
      parking: data.parking,
      rules: data.rules,
      today: PgFacts.day(Calendar.today()),
      visits: {
        days: data.visits.days,
        slots: data.visits.slots,
        nextDates: visitDates.slice(0, 8).map(PgFacts.day),
        lastDate: PgFacts.day(visitDates.at(-1)),
      },
    };
  }

  /**
   * List the rooms that fit a budget and a kind of sharing.
   *
   * :param data: the PG's data
   * :param filter: optional maxRent in rupees and sharing as the number of people
   * :return: the matching rooms, and a note when none of them has a free bed
   */
  static rooms(data, filter = {}) {
    const fits = (room) => (!filter.maxRent || room.rentPerMonth <= filter.maxRent)
      && (!filter.sharing || room.sharing === filter.sharing);
    const rooms = data.rooms.filter(fits).map((room) => PgFacts.room(data, room));
    const result = {
      pg: data.name,
      rooms: rooms,
    };
    if (!rooms.some((room) => room.bedsFree > 0)) {
      const open = data.rooms.filter((room) => room.bedsFree > 0).sort((a, b) => a.rentPerMonth - b.rentPerMonth);
      result.note = open.length
        ? `No free bed matches. The cheapest free bed is in the ${open[0].name} at ${PgFacts.rupees(open[0].rentPerMonth)} a month.`
        : "Every room is full right now.";
    }
    return result;
  }

  /**
   * Describe one room with what a student pays.
   *
   * :param data: the PG's data
   * :param room: the room from the data
   * :return: the room as plain JSON
   */
  static room(data, room) {
    const deposit = room.rentPerMonth * data.costs.depositMonths;
    return {
      id: room.id,
      name: room.name,
      sharing: room.sharing,
      bedsFree: room.bedsFree,
      features: room.features,
      rentPerMonth: PgFacts.rupees(room.rentPerMonth),
      // The plain number too, so a student's agent can add it to other costs.
      rentRupees: room.rentPerMonth,
      deposit: PgFacts.rupees(deposit),
      payOnMovingIn: PgFacts.rupees(room.rentPerMonth + deposit),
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
