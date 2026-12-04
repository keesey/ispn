import { css } from "@ispn/ui/css";
import { button } from "@ispn/ui/recipes";
import type { ReactNode } from "react";
import { readSocietyJson } from "@/lib/society";

/** The Society's PayPal account, in content/society/paypal.json (it changes with the treasurer). */
interface PayPalAccount {
  business: string;
  currency: string;
}

function account(): PayPalAccount {
  return readSocietyJson("paypal.json");
}

export interface PayPalButtonProps {
  /** What the payment is for, as PayPal shows it, e.g. "Donation" or "Regular Membership". */
  itemName: string;
  /** A fixed amount; leave out to let the payer choose (donations). */
  amount?: string;
  /** PayPal's "bn" code for the kind of button, e.g. "PP-DonationsBF" or "PP-BuyNowBF". */
  bn: string;
  children: ReactNode;
  /** What the payment is for, to screen readers, where the button's text alone ("Pay now") is
   * the same on several buttons: "for Student Membership". */
  context?: string;
}

/** A form that takes the reader to PayPal to pay the Society, as the old site's buttons did. */
export function PayPalButton({ itemName, amount, bn, children, context }: PayPalButtonProps) {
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
        <span className={css({ srOnly: true })}>
          {context ? ` ${context}` : ""} (opens PayPal in a new tab)
        </span>
      </button>
    </form>
  );
}
