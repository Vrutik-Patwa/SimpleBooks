import { useState } from "react";
import { loginSchema } from "../schemas/login";
import {
  Card,
  CardBody,
  CardHeader,
  CardFooter,
  Input,
  Select,
  SelectItem,
  Checkbox,
  Button,
  Divider,
} from "@nextui-org/react";
import { EyeFilledIcon } from "../Icons/EyeFilledIcon";
import { EyeSlashFilledIcon } from "../Icons/EyeSlashFilledIcon";
import { MailIcon } from "../Icons/MailIcon";
import { countries } from "./Countries";
import { FcGoogle } from "react-icons/fc";
import { SocialIcon } from "react-social-icons";
import { useFormik } from "formik";

const onSubmit = async (values, actions) => {
  console.log(values);
  actions.resetForm();
};

const Login = () => {
  const [isVisible, setIsVisible] = useState(false);

  const {
    values,
    errors,
    touched,
    isSubmitting,
    handleBlur,
    handleChange,
    handleSubmit,
    setFieldValue,
  } = useFormik({
    initialValues: {
      email: "",
      password: "",
      country: "",
      number: "",
      terms: false,
    },
    validationSchema: loginSchema,
    onSubmit,
  });

  // Shared props for showing validation errors
  const fieldState = (name) => ({
    isInvalid: Boolean(touched[name] && errors[name]),
    errorMessage: touched[name] && errors[name],
  });

  return (
    <div className="w-full max-w-md mx-auto px-4 py-8 self-center bg-background text-foreground">
      <Card className="p-2 sm:p-4" shadow="lg">
        <CardHeader className="flex-col gap-1 text-center">
          <h1 className="text-2xl font-bold">Try SimpleBooks for free</h1>
          <p className="text-small text-default-500">
            Create your account to get started
          </p>
        </CardHeader>

        <CardBody className="gap-4">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-4"
          >
            <Input
              id="email"
              name="email"
              type="email"
              label="Email"
              placeholder="you@example.com"
              variant="bordered"
              autoComplete="email"
              isRequired
              isClearable
              onClear={() => setFieldValue("email", "")}
              startContent={
                <MailIcon className="text-xl text-default-400 pointer-events-none" />
              }
              value={values.email}
              onChange={handleChange}
              onBlur={handleBlur}
              {...fieldState("email")}
            />

            <Input
              id="password"
              name="password"
              type={isVisible ? "text" : "password"}
              label="Password"
              placeholder="Enter your password"
              variant="bordered"
              autoComplete="new-password"
              isRequired
              value={values.password}
              onChange={handleChange}
              onBlur={handleBlur}
              endContent={
                <button
                  type="button"
                  onClick={() => setIsVisible((v) => !v)}
                  aria-label={isVisible ? "Hide password" : "Show password"}
                >
                  {isVisible ? (
                    <EyeSlashFilledIcon className="text-2xl text-default-400 pointer-events-none" />
                  ) : (
                    <EyeFilledIcon className="text-2xl text-default-400 pointer-events-none" />
                  )}
                </button>
              }
              {...fieldState("password")}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                name="country"
                label="Country"
                placeholder="Select"
                variant="bordered"
                selectedKeys={values.country ? [values.country] : []}
                onChange={handleChange}
                onBlur={handleBlur}
                {...fieldState("country")}
              >
                {countries.map((country) => (
                  <SelectItem key={country.key}>{country.label}</SelectItem>
                ))}
              </Select>

              <Input
                id="number"
                name="number"
                type="tel"
                label="Phone number"
                placeholder="Your number"
                variant="bordered"
                autoComplete="tel"
                isRequired
                value={values.number}
                onChange={handleChange}
                onBlur={handleBlur}
                {...fieldState("number")}
              />
            </div>

            <div>
              <Checkbox
                name="terms"
                size="sm"
                isSelected={values.terms}
                onChange={handleChange}
                onBlur={handleBlur}
              >
                I agree to the terms of service and policies
              </Checkbox>
              {touched.terms && errors.terms && (
                <p className="text-tiny text-danger mt-1">{errors.terms}</p>
              )}
            </div>

            <Button
              type="submit"
              color="primary"
              size="lg"
              className="font-semibold"
              fullWidth
              isLoading={isSubmitting}
            >
              Start free trial
            </Button>
          </form>

          <div className="flex items-center gap-3">
            <Divider className="flex-1" />
            <span className="text-tiny text-default-400">OR</span>
            <Divider className="flex-1" />
          </div>

          <Button
            variant="bordered"
            fullWidth
            startContent={<FcGoogle className="text-xl" />}
          >
            Continue with Google
          </Button>
        </CardBody>

        <CardFooter className="justify-center gap-4">
          <SocialIcon network="twitter" style={{ width: 36, height: 36 }} />
          <SocialIcon network="facebook" style={{ width: 36, height: 36 }} />
          <SocialIcon network="instagram" style={{ width: 36, height: 36 }} />
        </CardFooter>
      </Card>
    </div>
  );
};

export default Login;
