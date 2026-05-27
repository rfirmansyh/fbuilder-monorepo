import type { ReactNode } from 'react';

type TContainerProps = {
  children: ReactNode;
};

const Container = ({ children }: TContainerProps) => {
  return (
    <section className="section">
      <div className="grid-tracks active row block-el c-start-1 c-end-12">
        <div className="block-el c-start-1 c-end-1"></div>
        <div className="block-el c-start-2 c-end-2"></div>
        <div className="block-el c-start-3 c-end-3"></div>
        <div className="block-el c-start-4 c-end-4"></div>
        <div className="block-el c-start-5 c-end-5"></div>
        <div className="block-el c-start-6 c-end-6"></div>
        <div className="block-el c-start-7 c-end-7"></div>
        <div className="block-el c-start-8 c-end-8"></div>
        <div className="block-el c-start-9 c-end-9"></div>
        <div className="block-el c-start-10 c-end-10"></div>
        <div className="block-el c-start-11 c-end-11"></div>
        <div className="block-el c-start-12 c-end-12"></div>
      </div>

      {children}
    </section>
  );
};

export default Container;
