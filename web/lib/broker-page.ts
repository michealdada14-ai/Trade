/**
 * A share's page on Trading 212, which its iPhone app opens by itself. US shares end in .US and London ones in .GB.
 * Classes of a US share use a dot, so BRK-B is BRK.B.US. London ones, such as BT-A.L, are left out because their names there aren't confirmed.
 */
export function brokerPage(ticker: string): string | null {
  const [, code, letter, london] = /^([A-Z0-9]{1,6})(?:-([A-Z]))?(\.L)?$/.exec(ticker) ?? [];
  if (!code || (letter && london)) return null;
  return `https://www.trading212.com/trading-instruments/invest/${code}${letter ? `.${letter}` : ""}.${london ? "GB" : "US"}`;
}
