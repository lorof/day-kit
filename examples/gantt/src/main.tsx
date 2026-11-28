import { StrictMode, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Gantt, type Task } from './gantt'
import './styles.css'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

function day(offset: number): Date {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return date
}

const initialTasks: Task[] = [
  { id: 'research', title: 'Research', start: day(-3), end: day(4), allDay: true },
  { id: 'design', title: 'Design', start: day(2), end: day(12), allDay: true },
  { id: 'build', title: 'Build', start: day(10), end: day(28), allDay: true },
  { id: 'test', title: 'Test', start: day(24), end: day(33), allDay: true },
  { id: 'launch', title: 'Launch', start: day(34), end: day(35), allDay: true },
]

function App(): ReactNode {
  const [tasks, setTasks] = useState(initialTasks)
  const [scale, setScale] = useState<'day' | 'week' | 'month'>('day')
  return (
    <>
      <div className="toolbar">
        {(['day', 'week', 'month'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={scale === value}
            onClick={() => {
              setScale(value)
            }}
          >
            {value}
          </button>
        ))}
      </div>
      <p className="note">Drag a bar to move a task, drag its end to change its duration.</p>
      <Gantt
        tasks={tasks}
        scale={scale}
        timeZone={timeZone}
        onTaskChange={(change) => {
          setTasks((current) =>
            current.map((task) =>
              task.id === change.eventId
                ? { ...task, start: change.proposed.start, end: change.proposed.end }
                : task,
            ),
          )
        }}
      />
    </>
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
