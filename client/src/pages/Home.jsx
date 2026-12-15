import Cards from "../Components/Cards";
import cardData from "../Components/CardData";
import Login from "../Components/Login";

const Home = () => (
  <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center gap-10 px-4 py-10 xl:flex-row xl:items-start">
    <div className="grid flex-1 justify-items-center gap-8 md:grid-cols-2 md:[&>:last-child:nth-child(odd)]:col-span-2">
      {cardData().map((card) => (
        <Cards key={card.img} prop={card} />
      ))}
    </div>
    <Login />
  </main>
);

export default Home;
