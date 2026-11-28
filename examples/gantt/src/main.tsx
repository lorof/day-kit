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
  { id: 'discovery', title: 'Discovery', start: day(-3), end: day(6), allDay: true },
  {
    id: 'research',
    title: 'Research',
    start: day(-3),
    end: day(2),
    allDay: true,
    parent: 'discovery',
  },
  {
    id: 'interviews',
    title: 'Interviews',
    start: day(-1),
    end: day(3),
    allDay: true,
    parent: 'discovery',
    after: [{ taskId: 'research', type: 'SS', lagDays: 2 }],
  },
  {
    id: 'spec',
    title: 'Spec',
    start: day(3),
    end: day(6),
    allDay: true,
    parent: 'discovery',
    after: [{ taskId: 'interviews' }],
  },
  { id: 'delivery', title: 'Delivery', start: day(6), end: day(30), allDay: true },
  {
    id: 'design',
    title: 'Design',
    start: day(6),
    end: day(13),
    allDay: true,
    parent: 'delivery',
    after: [{ taskId: 'spec' }],
  },
  {
    id: 'build',
    title: 'Build',
    start: day(11),
    end: day(26),
    allDay: true,
    parent: 'delivery',
    after: [{ taskId: 'design', lagDays: -2 }],
  },
  {
    id: 'docs',
    title: 'Docs',
    start: day(15),
    end: day(20),
    allDay: true,
    parent: 'delivery',
    after: [{ taskId: 'design' }],
  },
  {
    id: 'test',
    title: 'Test',
    start: day(22),
    end: day(30),
    allDay: true,
    parent: 'delivery',
    after: [{ taskId: 'build', type: 'FF', lagDays: 4 }],
  },
  {
    id: 'launch',
    title: 'Launch',
    start: day(30),
    end: day(31),
    allDay: true,
    after: [{ taskId: 'test' }, { taskId: 'docs' }],
  },
]

function App(): ReactNode {
  const [tasks, setTasks] = useState(initialTasks)
  const [scale, setScale] = useState<'day' | 'week' | 'month'>('day')
  const [cascade, setCascade] = useState(true)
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
        <label className="check">
          <input
            type="checkbox"
            checked={cascade}
            onChange={(event) => {
              setCascade(event.target.checked)
            }}
          />
          Push successors
        </label>
      </div>
      <p className="note">
        Drag a bar to move a task, drag its end to change its duration. Critical tasks are dark;
        broken dependencies turn red.
      </p>
      <Gantt
        tasks={tasks}
        scale={scale}
        timeZone={timeZone}
        cascade={cascade}
        onTasksChange={(changes) => {
          const byId = new Map(changes.map((change) => [change.eventId, change.proposed]))
          setTasks((current) =>
            current.map((task) => {
              const proposed = byId.get(task.id)
              return proposed === undefined
                ? task
                : { ...task, start: proposed.start, end: proposed.end }
            }),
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
