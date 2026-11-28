import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ResourceSchedule, type Booking } from './resource-schedule'
import './styles.css'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

function at(hour: number, minute = 0): Date {
  const date = new Date()
  date.setHours(hour, minute, 0, 0)
  return date
}

const rooms = ['Atlas', 'Borealis', 'Cosmos']
const bookings: Booking[] = [
  { id: '1', room: 'Atlas', title: 'Standup', start: at(9), end: at(9, 30) },
  { id: '2', room: 'Atlas', title: 'Design review', start: at(10), end: at(12) },
  { id: '3', room: 'Atlas', title: 'Hiring sync', start: at(11), end: at(12, 30) },
  { id: '4', room: 'Borealis', title: 'Workshop', start: at(13), end: at(17) },
  { id: '5', room: 'Borealis', title: '1:1', start: at(14), end: at(14, 30) },
  { id: '6', room: 'Cosmos', title: 'All hands', start: at(16), end: at(17) },
]

const root = document.getElementById('root')
if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <ResourceSchedule rooms={rooms} bookings={bookings} timeZone={timeZone} />
    </StrictMode>,
  )
}
