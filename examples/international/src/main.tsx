import { StrictMode, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { InternationalCalendar, setups } from './international-calendar'
import { hebrewYearOverview } from './year-overview'
import './styles.css'

const year = hebrewYearOverview(new Date())

function App(): ReactNode {
  const [index, setIndex] = useState(0)
  const setup = setups[index] ?? setups[0]
  if (setup === undefined) return null
  return (
    <div className="layout">
      <div>
        <select
          value={index}
          onChange={(event) => {
            setIndex(Number(event.target.value))
          }}
        >
          {setups.map((item, itemIndex) => (
            <option key={item.calendarSystem} value={itemIndex}>
              {item.label}
            </option>
          ))}
        </select>
        <InternationalCalendar setup={setup} />
      </div>
      <section dir="rtl">
        <h3>Hebrew year {year.title}</h3>
        <ol>
          {year.months.map((month) => (
            <li key={month}>{month}</li>
          ))}
        </ol>
      </section>
    </div>
  )
}

const root = document.getElementById('root')
if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
