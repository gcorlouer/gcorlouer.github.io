---
layout: talk
title: "Combinatorics of saddles in Deep Linear Networks"
permalink: /talks/dln-saddle-combinatorics/
author_profile: true
share: true
excerpt: "Slides: critical points of deep linear networks, their symmetries, and a combinatorial decomposition of the saddle loci."
---

{% include base_path %}

<style>
  .slide-deck img {
    display: block;
    width: 100%;
    height: auto;
    margin: 0 0 1.5em;
    border: 1px solid #e3e3e3;
    border-radius: 4px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  }
  /* Use the empty right-hand gutter the theme reserves on wide screens */
  @media (min-width: 1200px) {
    .slide-deck { margin-right: -25%; }
  }
</style>

<p>
  <a class="btn btn--primary" href="{{ base_path }}/files/talks/dln-saddle-combinatorics.pdf">Download slides (PDF, 3.8 MB)</a>
</p>

<div class="slide-deck">
<img id="slide-1" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-01.webp" alt="Slide 1: Combinatorics of saddles in Deep Linear Networks" width="1600" height="900" loading="eager">
<img id="slide-2" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-02.webp" alt="Slide 2: Understanding Deep Learning" width="1600" height="900" loading="eager">
<img id="slide-3" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-03.webp" alt="Slide 3: Geometry: an example with SLT" width="1600" height="900" loading="lazy">
<img id="slide-4" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-04.webp" alt="Slide 4: Training dynamics: Deep Linear Networks" width="1600" height="900" loading="lazy">
<img id="slide-5" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-05.webp" alt="Slide 5: Deep linear network" width="1600" height="900" loading="lazy">
<img id="slide-6" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-06.webp" alt="Slide 6: Data, loss function, gradient flow" width="1600" height="900" loading="lazy">
<img id="slide-7" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-07.webp" alt="Slide 7: Gradient flow in DLNs" width="1600" height="900" loading="lazy">
<img id="slide-8" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-08.webp" alt="Slide 8: Singular values of the student matrix" width="1600" height="900" loading="lazy">
<img id="slide-9" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-09.webp" alt="Slide 9: Geometry of DLNs" width="1600" height="900" loading="lazy">
<img id="slide-10" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-10.webp" alt="Slide 10: Global minima and saddle point" width="1600" height="900" loading="lazy">
<img id="slide-11" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-11.webp" alt="Slide 11: Deep learning without poor local minima" width="1600" height="900" loading="lazy">
<img id="slide-12" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-12.webp" alt="Slide 12: Parametrization of critical points" width="1600" height="900" loading="lazy">
<img id="slide-13" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-13.webp" alt="Slide 13: Symmetries" width="1600" height="900" loading="lazy">
<img id="slide-14" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-14.webp" alt="Slide 14: Stratification of the global minima" width="1600" height="900" loading="lazy">
<img id="slide-15" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-15.webp" alt="Slide 15: Link with SLT" width="1600" height="900" loading="lazy">
<img id="slide-16" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-16.webp" alt="Slide 16: Discussion" width="1600" height="900" loading="lazy">
<img id="slide-17" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-17.webp" alt="Slide 17: Main result" width="1600" height="900" loading="lazy">
<img id="slide-18" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-18.webp" alt="Slide 18: What about saddle points?" width="1600" height="900" loading="lazy">
<img id="slide-19" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-19.webp" alt="Slide 19: Critical points correspond to cyclic conditions" width="1600" height="900" loading="lazy">
<img id="slide-20" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-20.webp" alt="Slide 20: The cyclic variety and critical locus" width="1600" height="900" loading="lazy">
<img id="slide-21" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-21.webp" alt="Slide 21: Equivariance and decomposition of the cyclic variety" width="1600" height="900" loading="lazy">
<img id="slide-22" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-22.webp" alt="Slide 22: Decomposition of the critical loci" width="1600" height="900" loading="lazy">
<img id="slide-23" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-23.webp" alt="Slide 23: Sketch of proof" width="1600" height="900" loading="lazy">
<img id="slide-24" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-24.webp" alt="Slide 24: Cyclic quiver" width="1600" height="900" loading="lazy">
<img id="slide-25" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-25.webp" alt="Slide 25: Cyclic variety as a cyclic quiver representation" width="1600" height="900" loading="lazy">
<img id="slide-26" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-26.webp" alt="Slide 26: Criticality kills the winding" width="1600" height="900" loading="lazy">
<img id="slide-27" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-27.webp" alt="Slide 27: Indecomposables of a cyclic quiver with finite paths" width="1600" height="900" loading="lazy">
<img id="slide-28" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-28.webp" alt="Slide 28: Indecomposable representations" width="1600" height="900" loading="lazy">
<img id="slide-29" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-29.webp" alt="Slide 29: Cyclic rank patterns as the relevant geometric invariant" width="1600" height="900" loading="lazy">
<img id="slide-30" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-30.webp" alt="Slide 30: Takeaways" width="1600" height="900" loading="lazy">
<img id="slide-31" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-31.webp" alt="Slide 31: Future work" width="1600" height="900" loading="lazy">
<img id="slide-32" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-32.webp" alt="Slide 32: SGD vs GD" width="1600" height="900" loading="lazy">
<img id="slide-33" src="{{ base_path }}/images/talks/dln-saddle-combinatorics/slide-33.webp" alt="Slide 33: Inversion formula" width="1600" height="900" loading="lazy">
</div>
