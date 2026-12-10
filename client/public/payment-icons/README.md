# Payment method icons

Every file here is a **placeholder**: a dashed grey chip with the method's name.
None of them is the real brand mark. They exist so the accepted-payments rows
can be laid out and reviewed before the official assets arrive.

**Replace all 13 before this store goes live.** Keep the filenames exactly as
listed — `src/config/paymentMethods.ts` points at these paths, so swapping the
files needs no code change.

| File | Method | Where the official asset comes from |
| --- | --- | --- |
| `visa.svg` | Visa | Visa Brand Center |
| `mastercard.svg` | Mastercard | Mastercard Brand Center |
| `amex.svg` | American Express | American Express brand/merchant assets |
| `discover.svg` | Discover | Discover Global Network brand assets |
| `jcb.svg` | JCB | JCB brand assets |
| `unionpay.svg` | UnionPay | UnionPay International brand assets |
| `apple-pay.svg` | Apple Pay | Apple Pay Marketing Guidelines |
| `google-pay.svg` | Google Pay | Google Pay brand guidelines |
| `link.svg` | Link | Stripe brand assets |
| `klarna.svg` | Klarna | Klarna brand/merchant assets |
| `afterpay.svg` | Afterpay | Afterpay/Clearpay brand assets |
| `alipay.svg` | Alipay | Alipay/Ant Group brand assets |
| `wechat-pay.svg` | WeChat Pay | WeChat Pay brand assets |

Stripe publishes a collected set of payment-method marks for merchants, which
is usually the quickest single source for most of the above. For the card
networks and wallets, each brand's own portal is authoritative and carries the
usage rules.

## Rules when you replace them

- Download the files; **never hot-link** a brand's CDN.
- Keep each logo's original colours and proportions — do not recolour or
  restyle a brand mark. The surrounding chip is ours to style; the mark is not.
- Each logo's own clear-space and minimum-size rules come from its brand
  guidelines, and some marks (Apple Pay in particular) restrict how and where
  they may be shown. Check the guidelines before publishing.
- Rendered height is 24px (`size="sm"`) or 32px (`size="md"`), set by
  `PaymentMethodIcons`; width scales freely, so keep the artwork's aspect ratio.
- Only methods with `enabled: true` in `src/config/paymentMethods.ts` are ever
  rendered, and that flag must match the Stripe Dashboard.
