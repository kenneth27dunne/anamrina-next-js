// Shared layout for the privacy and cookie policies: a navy header, then the
// policy in a white card. Section numbers are written into the headings.

export default function PolicyPage({ title, intro, updated, children }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-[#08163B] text-white py-16">
        <div className="container mx-auto px-6 md:px-12">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-bold mb-6">{title}</h1>
            <p className="text-xl text-gray-300">{intro}</p>
            <p className="text-sm text-gray-400 mt-4">Last updated: {updated}</p>
          </div>
        </div>
      </div>
      <div className="py-16">
        <div className="container mx-auto px-6 md:px-12">
          <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-8 md:p-12 space-y-10 text-gray-700 leading-relaxed policy-body">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PolicySection({ title, children }) {
  return (
    <section>
      <h2 className="text-2xl font-bold text-[#08163B] mb-4">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export function PolicyList({ items }) {
  return (
    <ul className="list-disc pl-6 space-y-2">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

/** Simple table that scrolls sideways on phones instead of squashing. */
export function PolicyTable({ head, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse min-w-[560px]">
        <thead>
          <tr>
            {head.map((cell) => (
              <th key={cell} className="text-left font-semibold text-[#08163B] bg-gray-50 border-b border-gray-200 px-3 py-2">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} className="align-top border-b border-gray-100 px-3 py-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
