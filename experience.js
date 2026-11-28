(() => {
  const experience = document.getElementById('experience');
  const dialog = document.getElementById('work-dialog');
  if (typeof dialog.showModal !== 'function') return;

  const preview = experience.querySelector('.experience-preview');
  const dialogTitle = dialog.querySelector('h2');
  const dialogArtwork = dialog.querySelector('.work-art');
  const dialogDescription = dialog.querySelector('#work-dialog-description');
  const dialogProjectSketch = dialog.querySelector('.work-project-sketch');
  const dialogProjectLink = dialog.querySelector('.work-project-link');
  const dialogWorkStatus = dialog.querySelector('.work-status');
  const etchedText = [dialogTitle, dialogDescription];
  const dialogLight = dialog.querySelector('.work-dialog-light');
  const glassSettings = document.querySelector('.glass-settings');
  const glassToggle = glassSettings.querySelector('summary');
  const animationSlider = glassSettings.querySelector('#work-animation-time');
  const animationReadout = glassSettings.querySelector('output[for="work-animation-time"]');
  const sidePanel = window.matchMedia('(min-width: 801px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(min-width: 561px) and (hover: hover) and (pointer: fine)');
  const projects = [...experience.querySelectorAll('.entry-work details')].map((details) => {
    const title = details.querySelector('summary span').textContent;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'work-trigger';
    button.textContent = title;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', dialog.id);
    details.replaceWith(button);
    return {
      button,
      title,
      art: details.dataset.art,
      description: details.querySelector('.work-content p').textContent,
      href: details.querySelector('.work-content .work-project-link')?.href,
    };
  });
  let frame = preview.firstElementChild;
  let displayed = null;
  let previewRequest = 0;
  let hovered = null;
  let focused = null;
  let opened = null;
  let dialogTrigger = null;
  let lightRequest = 0;
  let fadeTime;

  for (const [id, property] of [
    ['work-glass-transparency', '--glass-transparency'],
    ['work-artwork-transparency', '--artwork-transparency'],
  ]) {
    const slider = glassSettings.querySelector(`#${id}`);
    const readout = glassSettings.querySelector(`output[for="${id}"]`);
    function updateTransparency() {
      const { value } = slider;
      document.documentElement.style.setProperty(property, value);
      readout.value = `${value}%`;
      slider.setAttribute('aria-valuetext', `${value}% transparent`);
    }
    slider.addEventListener('input', updateTransparency);
    updateTransparency();
  }

  function updateAnimationTime() {
    fadeTime = reducedMotion.matches ? 0 : animationSlider.valueAsNumber;
    animationSlider.disabled = reducedMotion.matches;
    animationSlider.setAttribute('aria-valuetext', `${fadeTime} milliseconds`);
    animationReadout.value = `${fadeTime} ms`;
    document.documentElement.style.setProperty('--experience-fade-time', `${fadeTime}ms`);
    document.documentElement.style.setProperty('--work-vector-time', `${Math.min(fadeTime * 4, 1400)}ms`);
    if (fadeTime === 0) {
      for (const animation of frame.getAnimations?.({ subtree: true }) ?? []) animation.finish();
    }
  }
  animationSlider.addEventListener('input', updateAnimationTime);
  reducedMotion.addEventListener('change', updateAnimationTime);
  updateAnimationTime();

  glassSettings.hidden = false;
  glassSettings.addEventListener('focusout', (event) => {
    if (!glassSettings.contains(event.relatedTarget)) glassSettings.open = false;
  });
  document.addEventListener('pointerdown', (event) => {
    if (glassSettings.open && !glassSettings.contains(event.target)) glassSettings.open = false;
  });

  function setEtchedText(element, value) {
    for (const layer of element.children) layer.textContent = value;
  }

  function setArtwork(element, { art, title }) {
    element.dataset.art = art;
    element.querySelector('.work-vector--motif use').setAttribute('href', `#work-vector-${art}`);
    element.querySelector('.work-vector--span use').setAttribute('href', `#work-vector-${art}-span`);
    element.querySelector('.work-art-caption').textContent = title;
  }

  function openDialog(trigger, { title, description, art, sketch, href }) {
    glassSettings.open = false;
    dialogTrigger = trigger;
    setEtchedText(dialogTitle, title);
    setEtchedText(dialogDescription, description);

    dialogArtwork.classList.toggle('work-art--project', Boolean(sketch));
    dialogProjectSketch.hidden = !sketch;
    if (sketch) {
      delete dialogArtwork.dataset.art;
      dialogProjectSketch.replaceChildren(sketch.content.cloneNode(true));
      dialogArtwork.querySelector('.work-art-caption').textContent = title;
    } else {
      setArtwork(dialogArtwork, { art, title });
      dialogProjectSketch.replaceChildren();
    }

    dialogProjectLink.hidden = !href;
    dialogWorkStatus.hidden = Boolean(href);
    if (href) {
      dialogProjectLink.href = href;
      dialogProjectLink.textContent = `Open ${title}`;
    } else {
      dialogProjectLink.removeAttribute('href');
    }
    dialog.showModal();
  }

  function showProject(project) {
    const next = frame.cloneNode(true);
    setArtwork(next.querySelector('.work-art'), project);
    const nextCaption = next.querySelector('.work-art-caption');
    nextCaption.style.removeProperty('opacity');

    if (displayed && fadeTime > 0 && typeof next.animate === 'function' && typeof next.getAnimations === 'function'
      && Number(getComputedStyle(preview).opacity) > 0) {
      // Keep the visible artwork underneath if someone moves to another row mid-fade.
      const outgoing = [...preview.children];
      const duration = Math.round(fadeTime * 1.6);
      const captionFadeOut = Math.round(duration * 0.35);
      const captionDelay = Math.round(duration * 0.60);
      const outgoingCaptions = outgoing.map((previous) => {
        const caption = previous.querySelector('.work-art-caption');
        return { caption, opacity: Number(getComputedStyle(caption).opacity) };
      });

      // Retire interrupted titles from their current opacity and leave a gap before the next one.
      for (const { caption, opacity } of outgoingCaptions) {
        for (const animation of caption.getAnimations()) animation.cancel();
        caption.style.opacity = '0';
        if (opacity > 0) {
          caption.animate([{ opacity }, { opacity: 0 }], {
            duration: captionFadeOut, easing: 'ease-out', fill: 'backwards',
          });
        }
      }

      preview.append(next);
      const fade = next.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: 'ease-in-out' });
      nextCaption.animate([{ opacity: 0 }, { opacity: 1 }], {
        delay: captionDelay, duration: duration - captionDelay, easing: 'ease-in-out', fill: 'backwards',
      });
      fade.onfinish = () => {
        for (const previous of outgoing) previous.remove();
      };
    } else {
      preview.replaceChildren(next);
    }
    frame = next;
    displayed = project;
  }

  function showPreview() {
    if (previewRequest) return;
    previewRequest = requestAnimationFrame(() => {
      previewRequest = 0;
      const project = sidePanel.matches
        ? opened || focused || hovered
        : null;

      if (project && project !== displayed) showProject(project);
      experience.classList.toggle('experience-has-preview', Boolean(project));
    });
  }

  function updateLayout() {
    hovered = null;
    focused = projects.find(({ button }) => button === document.activeElement && button.matches(':focus-visible'));
    preview.hidden = !sidePanel.matches;
    experience.classList.toggle('experience-preview-mode', sidePanel.matches);
    showPreview();
  }

  for (const project of projects) {
    const { button } = project;
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      hovered = project;
      showPreview();
    });
    button.addEventListener('pointerleave', () => {
      hovered = null;
      showPreview();
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) focused = project;
      showPreview();
    });
    button.addEventListener('blur', () => {
      focused = null;
      showPreview();
    });
    button.addEventListener('click', () => {
      opened = project;
      openDialog(button, project);
      showPreview();
    });
  }

  for (const app of document.querySelectorAll('#projects .project-app[data-sketch]')) {
    const sketch = document.getElementById(`project-sketch-${app.dataset.sketch}`);
    if (!sketch) continue;
    app.setAttribute('aria-haspopup', 'dialog');
    app.setAttribute('aria-controls', dialog.id);
    app.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openDialog(app, {
        title: app.querySelector('.project-name').textContent,
        description: app.dataset.description,
        sketch,
        href: app.href,
      });
    });
  }
  dialogProjectLink.addEventListener('click', () => dialog.close());

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  function clearLight() {
    cancelAnimationFrame(lightRequest);
    lightRequest = 0;
    dialog.classList.remove('is-lit', 'is-art-lit');
  }

  dialog.addEventListener('pointermove', ({ pointerType, clientX, clientY }) => {
    if (pointerType !== 'mouse' || !finePointer.matches || reducedMotion.matches) return;
    cancelAnimationFrame(lightRequest);
    lightRequest = requestAnimationFrame(() => {
      lightRequest = 0;
      if (!dialog.open) return;
      const bounds = dialogLight.getBoundingClientRect();
      const x = clientX - bounds.left;
      const y = clientY - bounds.top;
      const overGlass = x >= 0 && x < bounds.width && y >= 0 && y < bounds.height;
      let overArtwork = false;
      if (overGlass) {
        const artworkBounds = dialogArtwork.getBoundingClientRect();
        overArtwork = clientX >= artworkBounds.left && clientX < artworkBounds.right
          && clientY >= artworkBounds.top && clientY < artworkBounds.bottom;
        const positions = etchedText.map((element) => element.getBoundingClientRect());
        dialogLight.style.setProperty('--light-x', `${x}px`);
        dialogLight.style.setProperty('--light-y', `${y}px`);
        etchedText.forEach((element, index) => {
          element.style.setProperty('--edge-x', `${clientX - positions[index].left}px`);
          element.style.setProperty('--edge-y', `${clientY - positions[index].top}px`);
        });
      }
      dialog.classList.toggle('is-lit', overGlass);
      dialog.classList.toggle('is-art-lit', overArtwork);
    });
  });
  dialog.addEventListener('pointerleave', clearLight);
  finePointer.addEventListener('change', clearLight);
  reducedMotion.addEventListener('change', clearLight);
  dialog.addEventListener('close', () => {
    clearLight();
    const trigger = dialogTrigger;
    dialogTrigger = null;
    opened = null;
    trigger?.focus({ preventScroll: true });
    showPreview();
  });

  document.addEventListener('keydown', (event) => {
    if (dialog.open || event.key !== 'Escape') return;
    if (glassSettings.open) {
      glassSettings.open = false;
      glassToggle.focus({ preventScroll: true });
      return;
    }
    if (!hovered && !focused) return;
    hovered = null;
    focused = null;
    showPreview();
  });

  sidePanel.addEventListener('change', updateLayout);
  updateLayout();
})();

(() => {
  const education = document.getElementById('education');
  const toolbox = education?.querySelector('.education-toolbox');
  const detailTemplate = education?.querySelector('#education-domain-detail-template');
  if (!toolbox || !detailTemplate) return;
  const title = toolbox.querySelector('.education-toolbox-title');
  const status = toolbox.querySelector('.education-tools-status');
  const clear = toolbox.querySelector('.education-toolbox-clear');
  const training = toolbox.querySelector('.education-training');
  const researchNote = education.querySelector('.education-return-note');
  const chart = education.querySelector('.education-chart');
  const narrowLayout = window.matchMedia('(max-width: 40em)');
  const tools = [...toolbox.querySelectorAll('.education-tool')];
  const routes = [...chart.querySelectorAll('.education-route[data-domains]')];
  const matches = (element, domains) => element.dataset.domains.split(' ').some((domain) => domains.includes(domain));
  const controls = [...education.querySelectorAll('.education-skill-group')].map((group) => {
    const heading = group.querySelector('h4');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'education-domain';
    button.dataset.domain = group.dataset.domain;
    button.setAttribute('aria-controls', 'education-tools');
    button.addEventListener('click', () => togglePin(button));
    button.append(...heading.childNodes);
    heading.classList.add('education-domain-heading');
    heading.append(button);
    return { group, button };
  });
  const domainsByTrigger = new Map(controls.map(({ button }) => [button, [button.dataset.domain]]));
  const degreeControls = [...education.querySelectorAll('.education-core h3')].map((heading) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'education-degree';
    button.append(...heading.childNodes);
    heading.append(button);
    const study = heading.closest('.education-study');
    const members = controls.filter(({ group }) => study.contains(group));
    domainsByTrigger.set(button, members.map(({ button: domainButton }) => domainButton.dataset.domain));
    const panel = document.createElement('div');
    panel.className = 'education-degree-details';
    panel.id = `${heading.id}-details`;
    panel.hidden = true;
    study.append(panel);
    button.addEventListener('click', () => {
      if (!narrowLayout.matches) {
        togglePin(button);
        return;
      }
      const expanded = panel.hidden;
      if (expanded && !panel.hasChildNodes()) panel.append(...members.map(buildDomainDetails));
      panel.hidden = !expanded;
      button.setAttribute('aria-expanded', String(expanded));
    });
    return { button, panel };
  });
  let hovered = null;
  let focused = null;
  let pinned = null;

  function buildDomainDetails({ group, button }) {
    const details = document.createElement('div');
    details.className = 'education-domain-details';
    const heading = document.createElement('h4');
    heading.className = 'education-detail-title';
    heading.append(...Array.from(button.childNodes, (node) => node.cloneNode(true)));
    details.append(heading, detailTemplate.content.cloneNode(true));
    const domain = button.dataset.domain;
    const domains = domainsByTrigger.get(button);
    const relatedTools = tools.filter((tool) => matches(tool, domains));
    const iconLabels = new Set(relatedTools.map((tool) => tool.textContent.trim()));
    const skills = [...group.querySelectorAll('.education-satellites li')]
      .filter((skill) => !iconLabels.has(skill.textContent.trim()));
    const panelSkills = details.querySelector('.education-detail-skills');
    const panelTools = details.querySelector('.education-tools');
    const panelNote = details.querySelector('.education-detail-note');

    panelSkills.replaceChildren(...skills.map((skill) => skill.cloneNode(true)));
    panelSkills.hidden = skills.length === 0;
    panelTools.replaceChildren(...relatedTools.map((tool) => {
      const icon = tool.cloneNode(true);
      icon.classList.add('is-highlighted');
      return icon;
    }));
    panelNote.textContent = domain === 'cad' ? training.textContent
      : domain === 'computational' ? researchNote.textContent : '';
    panelNote.hidden = !panelNote.textContent;
    return details;
  }

  function render() {
    const active = hovered ?? focused ?? pinned;
    const domains = domainsByTrigger.get(active) ?? [];
    const study = active?.closest('.education-study')?.dataset.study;
    toolbox.toggleAttribute('data-active', domains.length > 0);
    if (study) toolbox.dataset.study = study;
    else delete toolbox.dataset.study;
    title.textContent = active?.textContent ?? 'Skills & tools';
    clear.hidden = !pinned;
    training.hidden = !domains.includes('cad');
    chart.classList.toggle('education-chart-active', domains.length > 0);

    for (const trigger of domainsByTrigger.keys()) {
      const domain = trigger.dataset.domain;
      trigger.classList.toggle('is-highlighted', domain ? domains.includes(domain) : trigger === active);
      if (narrowLayout.matches) trigger.removeAttribute('aria-pressed');
      else trigger.setAttribute('aria-pressed', String(trigger === pinned));
    }
    for (const tool of tools) tool.classList.toggle('is-highlighted', matches(tool, domains));
    for (const route of routes) route.classList.toggle('is-highlighted', matches(route, domains));
  }

  function clearSelection(returnFocus = false) {
    if (returnFocus) pinned?.focus({ preventScroll: true });
    pinned = null;
    hovered = null;
    focused = null;
    status.textContent = 'Skill highlight cleared.';
    render();
  }

  function togglePin(trigger) {
    if (pinned === trigger) {
      clearSelection();
      return;
    }
    pinned = trigger;
    hovered = null;
    focused = null;
    status.textContent = `${trigger.textContent} skills highlighted.`;
    render();
  }

  for (const trigger of domainsByTrigger.keys()) {
    trigger.addEventListener('pointerenter', (event) => {
      if (narrowLayout.matches || event.pointerType !== 'mouse') return;
      hovered = trigger;
      render();
    });
    trigger.addEventListener('pointerleave', () => {
      if (hovered !== trigger) return;
      hovered = null;
      render();
    });
    trigger.addEventListener('focus', () => {
      if (narrowLayout.matches || !trigger.matches(':focus-visible')) return;
      focused = trigger;
      render();
    });
    trigger.addEventListener('blur', () => {
      if (focused !== trigger) return;
      focused = null;
      render();
    });
  }

  clear.addEventListener('click', () => clearSelection(true));
  education.addEventListener('keydown', (event) => {
    if (!narrowLayout.matches && event.key === 'Escape' && (pinned || hovered || focused)) clearSelection(event.target === clear);
  });

  function updateEducationLayout() {
    const mobile = narrowLayout.matches;
    education.classList.toggle('education-inline-mode', mobile);
    toolbox.hidden = mobile;
    hovered = null;
    focused = null;
    pinned = null;
    for (const { button, panel } of degreeControls) {
      panel.hidden = true;
      button.setAttribute('aria-controls', mobile ? panel.id : 'education-tools');
      if (mobile) {
        button.setAttribute('aria-expanded', 'false');
      } else {
        button.removeAttribute('aria-expanded');
      }
    }
    render();
  }

  narrowLayout.addEventListener('change', updateEducationLayout);
  updateEducationLayout();
})();
