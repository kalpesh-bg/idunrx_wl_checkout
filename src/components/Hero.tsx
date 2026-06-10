import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import heroCoverImage from "@/assets/hero_cover_image.png";
import productCard from "@/assets/products.png";
import heroCoverMobile from "@/assets/hero_cover_image_mobile.png";
import productCardMobile from "@/assets/products_mobile.png";
import medberriHeroBackground from "@/assets/medberri_hero_background.png";
import semiBgImage from "@/assets/semaglutide-medberri-bottle-withShadow.png";
import tirzepatideBgImage from "@/assets/trizepatide-medberri-bottle-withShadow.png";
import productDescription from '../assets/products.json';


const Hero = () => {
  const navigate = useNavigate();
  const { search } = useLocation();

  const prodCards = <div className="flex gap-3 md:gap-10 justify-start mt-4 max-w-2xl" onClick={() => navigate("/questionnaire" + search)} >
    <div className="grow flex flex-col max-w-sm rounded-xl overflow-hidden shadow-lg hover:shadow-xl pt-4 px-3 md:px-4 pb-6 card-bg semaglutide" >
      <h2 className="text-xl font-bold text-primary">Semaglutide</h2>
      <hr />
      <div className="grow"></div>

      <p className="text-sm text-primary">Starting at</p>
      <h2 className="text-3xl font-black text-primary">{productDescription.semaglutide.plans["6-month"].priceMonth.slice(0,-3)}<span className="text-base" >{productDescription.semaglutide.plans["6-month"].priceMonth.slice(-3)}</span></h2>
      <p className="text-xs text-primary">/Month</p>
      <div className="grow"></div>
      <span className="text-center md:text-start" >
        <p className="text-primary font-extrabold text-xs">Most Prescribed</p>
        <p className="text-black font-extrabold text-xs" >No Membership Fees</p>
        <p className="text-black  text-xs" >No Hidden Fees</p>
        <p className="text-black  text-xs">Everything Included</p>
      </span>
    </div>


    <div className="grow flex flex-col max-w-sm rounded-xl overflow-hidden shadow-lg  hover:shadow-xl pt-4 px-3 md:px-4 pb-6 card-bg tirzepatide " >
      <h2 className="text-xl font-bold text-primary">Tirzepatide</h2>
      <hr />
      <div className="grow"></div>

      <p className="text-sm text-primary">Starting at</p>
      <h2 className="text-3xl font-black text-primary">{productDescription.tirzepatide.plans["6-month"].priceMonth.slice(0,-3)}<span className="text-base" >{productDescription.tirzepatide.plans["6-month"].priceMonth.slice(-3)}</span></h2>
      <p className="text-xs text-primary">/Month</p>
      <div className="grow"></div>
      <span className="text-center md:text-start" >
        <p className="text-primary font-extrabold text-xs">Most Effective</p>
        <p className="text-black font-extrabold text-xs" >No Membership Fees</p>
        <p className="text-black  text-xs" >No Hidden Fees</p>
        <p className="text-black  text-xs">Everything Included</p>
      </span>
    </div>
  </div>;

  return (
    <section className="pt-16 pb-8 md:pt-24 md:pb-12 lg:pt-32 lg:pb-20 overflow-hidden relative" style={{
      backgroundImage: `url(${medberriHeroBackground})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat'
    }}>
      <div className="container mx-auto px-0 md:px-4 lg:px-8">
        {/* Mobile layout */}
        <div className="grid md:hidden gap-6 items-start px-4">
          <div className="space-y-3 pt-6">
            <h1 className="text-[23px] font-bolder leading-tight text-center text-foreground">
              <span className="whitespace-nowrap">START YOUR <span className="text-primary">WEIGHT LOSS</span></span>
              <br />
              <span className="whitespace-nowrap">JOURNEY WITH <span className="text-primary">GLP-1</span> TODAY</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Experience breakthrough <span className="font-bold">weight</span> management with our <span className="font-bold">cutting-edge treatments</span>
            </p>
            <div className="flex flex-col gap-3 pt-2">
              <div className="flex justify-start">
                <Button
                  variant="hero"
                  size="lg"
                  className="text-sm text-white font-semibold h-11 px-5 w-auto hero"
                  onClick={() => navigate("/questionnaire" + search)}
                >
                  GET STARTED
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
              {/* <a href="#" className="text-xs text-gray-500 hover:text-gray-700 transition-colors italic">Important Safety Information</a> */}
            </div>
            {prodCards}
          </div>
        </div>

        {/* Desktop/tablet layout */}
        <div className="hidden md:grid lg:grid-cols-2 mb-12 gap-8 md:gap-12 lg:gap-16 items-center px-4 md:px-0">
          {/* Left Content */}
          <div className="space-y-3 md:space-y-4 pt-4 md:pt-6 lg:pt-8">

            <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl xl:text-5xl font-bold leading-tight text-gray-900">
              <span className="whitespace-nowrap text-foreground">START YOUR <span className="text-primary">WEIGHT LOSS</span></span>{" "}
              <span className="whitespace-nowrap text-foreground">JOURNEY WITH <span className="text-primary">GLP-1</span> TODAY</span>
            </h1>

            <p className="text-sm md:text-base lg:text-lg text-muted-foreground max-w-2xl whitespace-nowrap">
              Experience breakthrough <span className="font-bold">weight</span> management with our <span className="font-bold">cutting-edge treatments:</span>
            </p>

            <div className="flex flex-col gap-2 md:gap-3 pt-1 md:pt-2">
              <div className="flex justify-start">
                <Button
                  variant="hero"
                  size="lg"
                  className="text-sm md:text-base text-white font-semibold h-12 md:h-14 px-6 md:px-8 w-auto hero"
                  onClick={() => navigate("/questionnaire" + search)}
                >
                  GET STARTED
                  <ArrowRight className="w-4 h-4 md:w-5 md:h-5" />
                </Button>
              </div>
              {/* <a 
                href="#" 
                className="text-xs text-gray-500 hover:text-gray-700 transition-colors italic"
              >
                Important Safety Information
              </a> */}

            </div>

            {/* Product Card Image */}
            {prodCards}


          </div>

          {/* Right Content - Composite Hero Image */}
          <div className="flex justify-end items-center h-[300px] sm:h-[350px] md:h-[400px] lg:h-[450px] relative">
            <div className="relative w-full h-full max-w-3xl">
              {/* Composite Hero Image */}
              <img
                src={heroCoverImage}
                alt="Hero Cover"
                className="w-full h-41 object-contain drop-shadow-2xl"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
