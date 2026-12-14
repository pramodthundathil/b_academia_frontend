import { FormModal } from '../../components/Form'
import { useApi } from '../../lib/query'
import type { Category, Course, Page } from '../../lib/types'

type Props = { course?: Course; onClose: () => void; onSubmit: (data: Record<string, unknown>) => Promise<unknown> }

export function CourseForm({ course, onClose, onSubmit }: Props) {
  const { data: categories } = useApi<Page<Category>>('/categories/?page_size=100')
  if (!categories) return null
  return (
    <FormModal<Record<string, unknown>>
      title={course ? 'Edit course' : 'Add course'}
      submit="Save course"
      onClose={onClose}
      values={
        course
          ? { ...course, category: course.category ?? '' }
          : { language: 'English', access_months: 24, pass_percentage: 40, certificate_enabled: true }
      }
      fields={[
        { name: 'title', label: 'Title', required: true },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'category', label: 'Category', type: 'select', options: categories.results.map((c) => ({ value: c.id, label: c.name })), help: 'Add categories in Academy settings.' },
        { name: 'level', label: 'Level', help: 'For example Beginner.' },
        { name: 'language', label: 'Language', required: true },
        { name: 'access_months', label: 'Months of access', type: 'number', required: true, min: 1 },
        { name: 'pass_percentage', label: 'Pass mark (%)', type: 'number', required: true, min: 0 },
        { name: 'certificate_enabled', label: 'Give a certificate on completion', type: 'checkbox' },
      ]}
      onSubmit={(data) => onSubmit({ ...data, category: data.category || null })}
    />
  )
}
