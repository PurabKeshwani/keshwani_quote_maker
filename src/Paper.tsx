import {
  type Quote,
  calculate,
  preparers,
  money,
  dateLabel,
  code,
} from "./model";

export function Paper({ quote: { draft: d, settings: s } }: { quote: Quote }) {
  const a = calculate(d);
  return (
    <article className="paper">
      <div className="letterhead">
        <img src={s.logo || "/mark.svg"} alt="" />
        <div>
          <strong>{s.shop}</strong>
          <div>{s.address}</div>
          {s.phone}
        </div>
        <div className="doc">
          <strong>Quotation</strong>
          <b>{code(d.number)}</b> · {dateLabel(d.date)}
        </div>
      </div>
      <div className="parties">
        <div>
          {(d.customer.name || d.customer.phone) && (
            <>
              Prepared for <b>{d.customer.name}</b> {d.customer.phone}
            </>
          )}
        </div>
        {d.preparer && (
          <div>
            Prepared by <b>{preparers[d.preparer]}</b>
          </div>
        )}
      </div>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Part description</th>
            <th>Qty</th>
            <th>Rate</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {a.rows.map((l, i) => (
            <tr key={l.id}>
              <td>{i + 1}</td>
              <td>{l.name}</td>
              <td>{l.qty}</td>
              <td>{money(l.price)}</td>
              <td>
                <b>{money(l.amount)}</b>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="closing">
        <div className="summary">
          {!!(a.assembly || a.discount || a.gst) && (
            <div>
              Subtotal <b>{money(a.subtotal)}</b>
            </div>
          )}
          {!!a.assembly && (
            <div>
              Assembly <b>{money(a.assembly)}</b>
            </div>
          )}
          {!!a.discount && (
            <div>
              Discount <b>−{money(a.discount)}</b>
            </div>
          )}
          {!!a.gst && (
            <div>
              GST ({d.charges.gstRate}%) <b>{money(a.gst)}</b>
            </div>
          )}
          <div className="paper-total">
            Total <strong>{money(a.total)}</strong>
          </div>
        </div>
        {d.customer.note.trim() && <p className="note">{d.customer.note}</p>}
        <footer>
          {!!Number(s.valid) && (
            <b>
              Valid for {s.valid} day{+s.valid === 1 ? "" : "s"} from the
              quotation date.{" "}
            </b>
          )}
          {s.terms}
        </footer>
      </div>
    </article>
  );
}
