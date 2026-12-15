// Props that show a Formik field's error on a NextUI input
export const fieldState = ({ touched, errors }, name) => ({
  isInvalid: Boolean(touched[name] && errors[name]),
  errorMessage: touched[name] && errors[name],
});
