import { readFileSync } from "node:fs";
import path from "node:path";
import { button } from "@ispn/ui/recipes";
import type { ReactNode } from "react";

/** The Society's PayPal account, in content/society/paypal.json (it changes with the treasurer). */
interface PayPalAccount {
  business: string;
  currency: string;
}

function account(): PayPalAccount {
  const file = path.join(process.cwd(), "../../content/society/paypal.json");
  return JSON.parse(readFileSync(file, "utf8"));
}

export interface PayPalButtonProps {
  /** What the payment is for, as PayPal shows it, e.g. "Donation" or "Regular Membership". */
  itemName: string;
  /** A fixed amount; leave out to let the payer choose (donations). */
  amount?: string;
  /** PayPal's "bn" code for the kind of button, e.g. "PP-DonationsBF" or "PP-BuyNowBF". */
  bn: string;
  children: ReactNode;
}

/** A form that takes the reader to PayPal to pay the Society, as the old site's buttons did. */
export function PayPalButton({ itemName, amount, bn, children }: PayPalButtonProps) {
  const { business, currency } = account();
  return (
    <form action="https://www.paypal.com/cgi-bin/webscr" method="post" target="_blank">
      <input type="hidden" name="cmd" value="_xclick" />
      <input type="hidden" name="business" value={business} />
      <input type="hidden" name="item_name" value={itemName} />
      {amount && <input type="hidden" name="amount" value={amount} />}
      <input type="hidden" name="no_shipping" value="0" />
      <input type="hidden" name="no_note" value="1" />
      <input type="hidden" name="currency_code" value={currency} />
      <input type="hidden" name="lc" value="US" />
      <input type="hidden" name="bn" value={bn} />
      <button type="submit" className={button()}>
        {children}
      </button>
    </form>
  );
}
