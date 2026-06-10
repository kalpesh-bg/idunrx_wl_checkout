import brandLogo from "@/assets/black_logo.png";
import secureIcon from "@/assets/secure-icon.png";

const CheckOutHeader = () => {
  return (
    <header
      className="w-full bg-white border-b border-slate-200"
      role="banner"
    >
      <div className="mx-auto flex items-center justify-between px-2 py-2">
        <div className="flex items-center ">
          <img
            src={brandLogo}
            alt="IdunRx"
            className="h-6 w-auto object-contain"
          />
        </div>

        <div className="flex items-center gap-2 md:gap-2">
          <div className="text-right leading-tight text-xs md:text-sm text-slate-600">
            <p>Questions? Call us</p>
            <a href="tel:+18887912393" className="font-bold text-slate-900">
              1 (888) 791-2393
            </a>
          </div>

          <div className="flex items-center border border-slate-300 rounded-[7px] px-2 md:px-3 py-2 bg-white">
            <img
              src={secureIcon}
              alt="Secure Payment"
              className="h-6 md:h-9 w-6 md:w-9 object-contain"
            />
            <div className="text-slate-800 uppercase leading-[11px] md:leading-[0.8]">
              <span className="text-[13px] md:text-base font-black">
                Secure
              </span>
              <br />
              <span className="text-[11px] md:text-[13px] font-semibold">
                Payment
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default CheckOutHeader;
