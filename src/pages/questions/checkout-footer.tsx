const CheckoutFooter = () => {
  return (
    <footer className="w-full mt-auto" role="contentinfo">
      <div className="container mx-auto max-w-7xl px-4">
        <div className="flex flex-col justify-center items-center py-4 gap-4">
          <div className="w-full h-px bg-slate-300/70 max-w-7xl mx-auto" />
          <div className="text-slate-700 text-xs mb-8">
            <p className="text-justify">
              *All medical services, including clinical evaluations, treatment
              planning, and prescribing decisions, are provided exclusively by
              licensed independent medical providers. IdunRx provides the
              technology platform and administrative coordination services.
              IdunRx does not provide medical services, does not employ
              healthcare providers, and does not practice medicine.
            </p>
            <br />
            <p className="text-justify">
              *IdunRx is committed to making its website accessible to all
              users, including individuals with disabilities. If you
              experience difficulty accessing any content on this website,
              please contact support.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default CheckoutFooter;
