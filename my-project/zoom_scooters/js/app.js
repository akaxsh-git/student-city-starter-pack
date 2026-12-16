import { PickupBook } from "./pickup-book.js";
import { ScooterData } from "./scooter-data.js";
import { ScooterPage } from "./scooter-page.js";

/**
 * Starts the page. index.html loads this module.
 *
 * App.page is the one running page. The assistant's actions and its confirmation dialog
 * import it from here, so they share the page's data and pickup bookings.
 */
export class App {
  /** The running page, set when this module loads. */
  static page = null;

  /**
   * Load the shop's data and show it.
   *
   * :param doc: the page's document
   * :return: the running page
   * :raises Error: when scooter-data.json cannot be used, after saying so on the page
   */
  static async start(doc) {
    try {
      const data = await ScooterData.load();
      const page = new ScooterPage(doc, data, new PickupBook(data));
      page.start();
      return page;
    } catch (error) {
      const message = doc.getElementById("load-error");
      message.textContent = `This page could not load its details. ${error.message}`;
      message.hidden = false;
      throw error;
    }
  }
}

// Modules that import App wait for this, so they never see a page without its data.
App.page = await App.start(document);
