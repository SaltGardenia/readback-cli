import type {
  ClassicAmount, CreatePassiveSellOfferView, Line, ManageBuyOfferView, ManageSellOfferView, PathPaymentStrictReceiveView,
  PathPaymentStrictSendView,
} from "stellar-readback";
import type { ShowMessages } from "../messages.ts";
import { accountText, assetText, type OperationText } from "./parts.ts";

type PathPayment = PathPaymentStrictSendView | PathPaymentStrictReceiveView;
type Offer = ManageSellOfferView | ManageBuyOfferView | CreatePassiveSellOfferView;

/** The largest amount that the ledger can hold. */
const LARGEST_UNITS = "9223372036854775807";
const amountText = (amount: ClassicAmount): string => `${amount.formatted} ${assetText(amount.asset)}`;

/** Text for `pathPaymentStrictSend` and `pathPaymentStrictReceive`. */
export function formatPathPayment(op: PathPayment, msg: ShowMessages): OperationText {
  const x = msg.exchange;
  const to = accountText(op.to);
  const receiver = op.to.address === op.from.address ? null : to;
  const isSend = op.kind === "pathPaymentStrictSend";
  const pays = isSend ? op.send : op.sendMax;
  const gets = isSend ? op.receiveMin : op.receive;
  const lines: Line[] = [
    { label: msg.payer, value: accountText(op.from) },
    { label: msg.recipient, value: to },
    { label: isSend ? x.send : x.sendMax, value: amountText(pays) },
    { label: isSend ? x.receiveMin : x.receive, value: amountText(gets) },
  ];
  if (op.path.length > 0) lines.push({ label: x.path, value: op.path.map(assetText).join(" > ") });
  return {
    sentence: (isSend ? x.strictSend : x.strictReceive)(amountText(pays), amountText(gets), receiver),
    lines,
    ...(pays.units === LARGEST_UNITS ? { caution: x.noLimit } : {}),
  };
}

/** Text for the three operations that change an offer on the Stellar exchange. */
export function formatOffer(op: Offer, msg: ShowMessages): OperationText {
  const x = msg.exchange;
  const selling = assetText(op.selling);
  const buying = assetText(op.buying);
  const lines: Line[] = [{ label: msg.account, value: accountText(op.account) }];
  if (op.offerId !== null) lines.push({ label: x.offerId, value: op.offerId });
  if (op.action === "delete") {
    lines.push({ label: x.selling, value: selling }, { label: x.buying, value: buying });
    return { sentence: x.remove(op.offerId, selling, buying), lines };
  }
  const isBuy = op.kind === "manageBuyOffer";
  const amount = amountText(op.amount);
  const [unit, other] = isBuy ? [buying, selling] : [selling, buying];
  lines.push(
    { label: x.selling, value: isBuy ? selling : amount },
    { label: x.buying, value: isBuy ? amount : buying },
    { label: x.priceLabel, value: x.price(`${op.price.formatted} ${other}`, unit, op.price.exact) },
  );
  const sentence = op.action === "create"
    ? (isBuy ? x.buy : x.sell)(amount, other)
    : (isBuy ? x.updateBuy : x.updateSell)(op.offerId, amount, other);
  return { sentence, lines };
}
