import About from "./components/home/about";
import Products from "./components/home/products";
import Welcome from "./components/home/welcome";

export default function HomePage (){
  return (
    <div className="w-full h-full overflow-hidden flex flex-col items-center">
      <Welcome />
      <Products />
      <About />
    </div>
  )
}