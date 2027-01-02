/** صفحة PDF واحدة بمقاس A4 بالعرض تملؤها صورة JPEG، من غير أي مكتبة إضافية */
export async function jpegToA4Pdf(jpeg: Blob, width: number, height: number): Promise<Blob> {
  // 297mm × 210mm بوحدة النقطة (1/72 بوصة)
  const PW = 841.89
  const PH = 595.28
  const parts: BlobPart[] = []
  const offsets: number[] = []
  let size = 0
  const push = (p: string | Blob) => {
    parts.push(p)
    size += typeof p === 'string' ? p.length : p.size // النصوص هنا كلها ASCII
  }
  const obj = (body: string, stream?: string | Blob) => {
    offsets.push(size)
    push(`${offsets.length} 0 obj\n${body}\n`)
    if (stream !== undefined) {
      push('stream\n')
      push(stream)
      push('\nendstream\n')
    }
    push('endobj\n')
  }

  const page = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`
  push('%PDF-1.4\n')
  obj('<< /Type /Catalog /Pages 2 0 R >>')
  obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  obj(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`)
  obj(`<< /Length ${page.length} >>`, page)
  obj(
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>`,
    jpeg
  )
  const xref = size
  push(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`)
  for (const o of offsets) push(`${String(o).padStart(10, '0')} 00000 n \n`)
  push(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}
