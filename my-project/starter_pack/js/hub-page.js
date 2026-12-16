import { Directory, KINDS, Profile } from "./hub.js";

/**
 * The running page: the profile form and the list of providers for the chosen city.
 * The assistant's actions read it through App.page, as the form does.
 */
export class HubPage {
  /**
   * :param doc: the page's document
   * :param directory: the loaded Directory
   */
  constructor(doc, directory) {
    this.doc = doc;
    this.directory = directory;
  }

  /** Fill in the city list, show the providers and listen to the form. */
  start() {
    const select = this.doc.getElementById("profile-city");
    for (const city of this.directory.cityNames()) {
      const option = this.doc.createElement("option");
      option.value = city;
      option.textContent = city;
      select.append(option);
    }
    this.doc.getElementById("profile-form").addEventListener("input", () => this.render());
    this.doc.getElementById("profile-form").addEventListener("submit", (event) => event.preventDefault());
    this.render();
  }

  /**
   * Read the form.
   *
   * :return: the cleaned profile
   */
  profile() {
    const value = (id) => this.doc.getElementById(id).value;
    return Profile.from({
      city: value("profile-city"),
      college: value("profile-college"),
      budget: value("profile-budget"),
      diet: value("profile-diet"),
    });
  }

  /**
   * What the assistant's profile read returns: the form, or a note that it is empty.
   *
   * :return: the profile, plus a note about what is missing
   */
  profileForAgent() {
    const profile = this.profile();
    const missing = ["city", "college", "budget", "diet"].filter((key) => !profile[key]);
    return { ...profile, notFilledIn: missing };
  }

  /**
   * What the directory holds for the city in the form, or for the city the assistant asks.
   *
   * :param city: a city name, or nothing to use the form's
   * :return: the directory's answer, as Directory.forCity gives it
   */
  directoryFor(city) {
    return this.directory.forCity(city ?? this.profile().city);
  }

  /** Redraw the provider list for the chosen city. */
  render() {
    const list = this.doc.getElementById("provider-list");
    const note = this.doc.getElementById("providers-note");
    list.replaceChildren();
    const found = this.directory.forCity(this.profile().city);
    if (!found.ok) {
      note.textContent = "Choose a city above to see its PGs, tiffin services and scooter shops.";
      return;
    }
    note.textContent = found.missing.length
      ? `Nothing yet in ${found.city} for: ${found.missing.join(", ")}.`
      : `Everything you need is in ${found.city}.`;
    if (found.joinLink) {
      // A provider who runs a PG, tiffin or scooter shop here can ask to be listed.
      const join = this.doc.createElement("a");
      join.href = found.joinLink;
      join.textContent = " Run one of these? Ask to be listed.";
      note.append(join);
    }
    for (const kind of KINDS) {
      const providers = found.providers[kind.id];
      if (providers.length === 0) {
        continue;
      }
      const heading = this.doc.createElement("h3");
      heading.textContent = kind.label;
      const cards = this.doc.createElement("ul");
      cards.className = "cards";
      for (const provider of providers) {
        const card = this.doc.createElement("li");
        const link = this.doc.createElement("a");
        link.href = provider.page;
        link.textContent = provider.name;
        const area = this.doc.createElement("p");
        area.textContent = `${provider.area}, ${found.city}`;
        card.append(link, area);
        cards.append(card);
      }
      list.append(heading, cards);
    }
  }
}
