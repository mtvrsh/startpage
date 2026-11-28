export interface AddFormFields {
  url: string
  name: string
  error: boolean
  errorMessage: string
}

// Shared submit flow for the two "add URL" column forms. The caller owns the
// `$state` fields (and its `adding` binding); both forms get the same trimming,
// error handling and success reset.
export function createAddForm(
  form: AddFormFields,
  add: (url: string, name?: string) => Promise<void>,
  close: () => void,
) {
  return (event: SubmitEvent) => {
    event.preventDefault()

    form.error = false
    form.errorMessage = ''

    const url = form.url.trim()
    if (!url) {
      form.error = true
      return
    }

    add(url, form.name)
      .then(() => {
        form.url = ''
        form.name = ''
        close()
      })
      .catch((reason) => {
        form.error = true
        form.errorMessage =
          typeof reason === 'string'
            ? reason
            : reason instanceof Error
              ? reason.message
              : String(reason)
      })
  }
}
