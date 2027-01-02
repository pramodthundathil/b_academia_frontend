import { useState } from 'react'
import { FormModal } from '../../components/Form'
import { PictureInput } from '../../components/PictureInput'
import { namedChoice } from '../../lib/choices'
import { useCan } from '../../lib/session'
import type { Course } from '../../lib/types'

type Props = {
  course?: Course
  onClose: () => void
  /** `image` is a new file, the address of the one it has, or empty for none. */
  onSubmit: (data: Record<string, unknown>, image: string | File) => Promise<unknown>
}

export function CourseForm({ course, onClose, onSubmit }: Props) {
  const can = useCan()
  const [image, setImage] = useState<string | File>(course?.image ?? '')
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
        { name: 'category', label: 'Category', type: 'picker', source: '/categories/', option: namedChoice, shown: course?.category_name, none: 'No category', help: 'Add categories in Academy settings.' },
        { name: 'level', label: 'Level', help: 'For example Beginner.' },
        { name: 'language', label: 'Language', required: true },
        { name: 'access_months', label: 'Months of access', type: 'number', required: true, min: 1 },
        { name: 'pass_percentage', label: 'Pass mark (%)', type: 'number', required: true, min: 0 },
        { name: 'certificate_enabled', label: 'Give a certificate on completion', type: 'checkbox' },
      ]}
      onSubmit={(data) => onSubmit({ ...data, category: data.category || null }, image)}
    >
      {can('course.update') && <PictureInput label="Course picture" value={image} onChange={setImage} />}
    </FormModal>
  )
}
