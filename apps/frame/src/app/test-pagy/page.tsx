import React, { PropsWithChildren } from 'react';

const Section = ({ children }: PropsWithChildren) => {
  return (
    <section className="section">
      <div className="grid-tracks active row block -start-left -end-right">
        <div className="block -start-left -end-left"></div>
        <div className="block -start-1 -end-1"></div>
        <div className="block -start-2 -end-2"></div>
        <div className="block -start-3 -end-3"></div>
        <div className="block -start-4 -end-4"></div>
        <div className="block -start-5 -end-5"></div>
        <div className="block -start-6 -end-6"></div>
        <div className="block -start-7 -end-7"></div>
        <div className="block -start-8 -end-8"></div>
        <div className="block -start-9 -end-9"></div>
        <div className="block -start-10 -end-10"></div>
        <div className="block -start-11 -end-11"></div>
        <div className="block -start-12 -end-12"></div>
        <div className="block -start-right -end-right"></div>
      </div>

      {children}
    </section>
  );
};

const PagyPage = () => {
  return (
    <div className="frame-canvas w-screen min-h-screen overflow-hidden flex flex-col pt-8">
      <main className="frame-content flex-grow-1">
        <Section></Section>
      </main>
    </div>
  );
};

export default PagyPage;
