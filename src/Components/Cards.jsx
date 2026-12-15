import {
  Card,
  CardBody,
  Divider,
  CardHeader,
  Image,
  CardFooter,
} from "@nextui-org/react";
import { Link } from "react-router-dom";
import { ArrowTopRightOnSquareIcon } from "@heroicons/react/24/outline";
import { t } from "../i18n";

const Cards = (props) => {
  return (
    <div className="card">
      <div className="card-inner">
        <div className="card-front">
          <Card className="h-full w-full shadow-2xl">
            <CardBody className="flex flex-col items-center">
              <Image
                alt=""
                className="object-cover rounded-xl mt-2"
                src={props.prop.img}
                width={246}
              />
              <h4 className="font-semibold text-lg flex-1 flex items-center">
                {props.prop.text}
              </h4>
            </CardBody>
          </Card>
        </div>
        <div className="card-back">
          <Card className="h-full w-full shadow-2xl">
            <CardHeader className="flex ml-2 w-full font-semibold text-xl mt-2">
              {props.prop.text}
            </CardHeader>

            <Divider />
            <CardBody className="ml-2 text-justify flex">
              <div className="mr-2">{props.prop.body}</div>
            </CardBody>
            <Divider className="w-full" />
            <CardFooter className="w-full flex justify-center">
              <Link
                to="/signin"
                className="flex items-center gap-2 font-bold text-primary"
              >
                {t("Sign In now")}
                <ArrowTopRightOnSquareIcon className="size-4" />
              </Link>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Cards;
