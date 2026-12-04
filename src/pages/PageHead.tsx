import './PageHead.css'

/** A page's name, where every screen starts. The screens that fill each page come in their own changes. */
export function PageHead({ title }: { title: string }) {
  return (
    <div className="pg-head">
      <h1>{title}</h1>
    </div>
  )
}
