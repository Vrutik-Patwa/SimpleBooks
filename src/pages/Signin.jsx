import { useState } from "react";
import {
  Button,
  Card,
  CardBody,
  Divider,
  Input,
  Link,
} from "@nextui-org/react";
import { useFormik } from "formik";
import { FcGoogle } from "react-icons/fc";
import { FaGithub, FaTwitter } from "react-icons/fa";
import { MailIcon } from "../Icons/MailIcon";
import { EyeFilledIcon } from "../Icons/EyeFilledIcon";
import { EyeSlashFilledIcon } from "../Icons/EyeSlashFilledIcon";
import { useNavigate } from "react-router-dom";
import { useData } from "../context/DataContext";

import NavBar from "../Components/NavBar";

const Signin = () => {
  const { values, handleBlur, handleChange, handleSubmit, setFieldValue } =
    useFormik({
      initialValues: {
        username: "",
        password: "",
      },
      onSubmit: (formValues) => {
        (login("demo", "admin"), // temporary until the API is ready
          console.log(formValues)); // connect your login API here
      },
    });

  const navigate = useNavigate();
  const { setRole } = useData();

  const login = (token, role) => {
    localStorage.setItem("token", token);
    setRole(role);
    navigate("/home");
  };

  // Theme logic (unchanged)
  const [styles, setStyles] = useState(true);
  function changeTheme() {
    setStyles((prevState) => !prevState);
  }

  const [isVisible, setIsVisible] = useState(false);

  return (
    <div
      className={`flex flex-col min-h-screen bg-background text-foreground ${
        styles ? "dark" : ""
      }`}
    >
      <NavBar theme={changeTheme} mode={styles} />

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Card className="w-full max-w-sm border border-divider" shadow="md">
          <CardBody className="gap-5 p-6 sm:p-8">
            <div className="space-y-1 text-center">
              <h1 className="text-2xl font-bold">Welcome back</h1>
              <p className="text-small text-default-500">
                Sign in to your SimpleBooks account
              </p>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Input
                id="username"
                name="username"
                label="Username"
                placeholder="Enter your username"
                variant="bordered"
                autoComplete="username"
                isRequired
                isClearable
                onClear={() => setFieldValue("username", "")}
                startContent={
                  <MailIcon className="text-xl text-default-400 pointer-events-none" />
                }
                value={values.username}
                onChange={handleChange}
                onBlur={handleBlur}
              />
              <Input
                id="password"
                name="password"
                type={isVisible ? "text" : "password"}
                label="Password"
                placeholder="Enter your password"
                variant="bordered"
                autoComplete="current-password"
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
              />
              <Link href="#" size="sm" className="self-end">
                Forgot password?
              </Link>
              <Button
                type="submit"
                fullWidth
                className="bg-button text-black font-semibold"
              >
                Sign in
              </Button>
            </form>

            <Button
              type="button"
              variant="bordered"
              fullWidth
              onPress={() => login("guest", "staff")}
            >
              Continue as guest
            </Button>
            <div className="flex items-center gap-3">
              <Divider className="flex-1" />
              <span className="text-tiny text-default-400">
                or continue with
              </span>
              <Divider className="flex-1" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Button variant="bordered" aria-label="Log in with Google">
                <FcGoogle className="text-xl" />
              </Button>
              <Button variant="bordered" aria-label="Log in with Twitter">
                <FaTwitter className="text-xl" />
              </Button>
              <Button variant="bordered" aria-label="Log in with GitHub">
                <FaGithub className="text-xl" />
              </Button>
            </div>
            <p className="text-center text-small text-default-500">
              Don&apos;t have an account?{" "}
              <Link href="#" size="sm">
                Sign up
              </Link>
            </p>
          </CardBody>
        </Card>
      </main>
    </div>
  );
};

export default Signin;
