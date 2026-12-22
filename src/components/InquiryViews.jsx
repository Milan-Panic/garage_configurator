// 3D pogledi koji su stigli uz upit; klik otvara sliku u punoj veličini.
export function InquiryViews({ files }) {
  if (!Array.isArray(files) || files.length === 0) return null
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {files.map((file) => (
        <a key={file} href={`/api/inquiry-views/${file}`} target="_blank" rel="noreferrer">
          <img src={`/api/inquiry-views/${file}`} alt="Pogled na objekat" className="h-24 w-full rounded-md object-cover" />
        </a>
      ))}
    </div>
  )
}
