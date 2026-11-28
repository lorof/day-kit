import { mountRangePicker } from './calendar'
import './styles.css'

const root = document.getElementById('root')
if (root !== null) {
  root.style.maxWidth = '320px'
  mountRangePicker(root, Intl.DateTimeFormat().resolvedOptions().timeZone)
}
