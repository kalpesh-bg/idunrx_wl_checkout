import { Button } from "@/components/ui/button";
import medberri_logo from "@/assets/black_logo.png";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

const Navbar = () => {
  const navigate = useNavigate();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white backdrop-blur-md border-b border-gray-200">
      <div className="container mx-auto px-4 md:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Left - Logo and Navigation Links */}
          <div className="flex items-center gap-8">
            <a href="/" className="flex items-center">
              <img
                src={medberri_logo}
                alt="IdunRx Logo"
                className="h-7 md:h-7 object-contain"
              />
            </a>
            <div className="hidden md:flex items-center gap-6">
              <a
                href="#how-it-works"
                className="text-sm md:text-base font-medium text-gray-700 hover:text-primary transition-colors duration-200 ease-out"
              >
                How it works
              </a>
              <a
                href="#pricing"
                className="text-sm md:text-base font-medium text-gray-700 hover:text-primary transition-colors duration-200 ease-out"
              >
                Pricing
              </a>
            </div>
          </div>

          {/* Right - Buttons */}
          <div className="flex items-center gap-2 md:gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                window.open("https://member.idunrx.com/", "_blank")
              }
              className="text-xs md:text-sm px-2 md:px-4 text-gray-700 hover:bg-primary/8 transition-colors duration-200 ease-out"
            >
              Sign In
            </Button>
            <Button
              variant="hero"
              size="sm"
              onClick={() => navigate("/questionnaire")}
              className="text-xs md:text-sm px-3 md:px-5 text-white font-semibold"
            >
              Get Started
              <ArrowRight className="w-4 h-4 md:w-5 md:h-5 text-white" />
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
