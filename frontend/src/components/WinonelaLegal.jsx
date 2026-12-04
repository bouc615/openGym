import { useEffect, useRef } from 'react'

const POLICIES = {
  terms: {
    title: 'Terms of Service',
    updated: 'Last updated: December 4, 2026',
    sections: [
      ['Using Winonela', [
        'These Terms of Service apply to the Winonela Pilates app and related training services. By creating an account or using the app, you agree to these terms. If you do not agree, do not create an account or use the service.',
        'You must be legally able to accept these terms where you live. If you are under the age of legal adulthood, use the app with permission and supervision from a parent or guardian.',
      ]],
      ['Your account', [
        'Provide an email address you control and keep your sign-in details private. You are responsible for activity on your account. Contact us promptly if you believe someone else has accessed it.',
        'You may use the account and its training features for your personal, non-commercial use. Do not share account access, interfere with the service, or use it unlawfully.',
      ]],
      ['Orders and training access', [
        'Some app content is available after Winonela confirms that the order number you submit exists. We use it to verify access and associate that access with your account. The purchase itself remains subject to the terms shown by Amazon and the seller.',
      ]],
      ['Training content and safety', [
        'Exercises, classes, and other app content are for general fitness and education. They are not medical advice, diagnosis, or treatment. Ask a qualified health professional whether an exercise program is appropriate for you, especially if you have an injury or health concern.',
        'Use your equipment as instructed, exercise within your abilities, and stop if you feel pain, dizziness, or unusual discomfort. You are responsible for choosing whether and how to participate.',
      ]],
      ['Our content and your records', [
        'Winonela and its licensors own the app, classes, videos, text, and visual materials. You may view them through the app for personal use. You may not copy, publish, sell, redistribute, or publicly perform them without written permission.',
        'You keep rights to the workout information and notes you submit. You allow Winonela to store and process them only as needed to operate, secure, and provide the service described in the Privacy Policy.',
      ]],
      ['Availability and changes', [
        'We may update or temporarily suspend parts of the service for maintenance, security, or operational reasons. We may revise these terms; when a material change affects your use, we will provide notice in the app or by email where reasonably possible. Continued use after the effective date means you accept the revised terms.',
      ]],
      ['Disclaimers and liability', [
        'The service is provided as available. To the extent permitted by law, Winonela disclaims implied warranties and is not responsible for indirect or consequential loss arising from your use of the service. Nothing in these terms limits rights or liability that applicable law does not allow us to limit.',
      ]],
      ['Contact', [
        'Questions about these terms? Email contact@winonela.com.',
      ]],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: December 4, 2026',
    sections: [
      ['Information we handle', [
        'Account details: your email address, nickname, and account identifiers used to sign you in and sync your account.',
        'Order and access details: the order number you submit and the result of the eligibility check associated with your account.',
        'Training information: plans, workouts, exercise and class activity, training history, body weight, measurements, and preferences that you choose to save.',
        'Technical information: basic request and security logs such as IP address, device or browser type, timestamps, app version, and error details, where provided by our hosting and security services.',
      ]],
      ['How we use information', [
        'We use this information to create and secure your account, verify order-based access, sync your plans and training history across devices, provide classes and app features, troubleshoot problems, prevent abuse, and respond to support or legal requests.',
        'Some app data is stored on your device. When you sign in and use sync, the information you choose to save is sent to Winonela so it can be available to your account on other devices.',
      ]],
      ['Service providers and sharing', [
        'We share the information needed to operate the app with Supabase (account authentication and database), Vercel (website and API hosting), Resend (account email), and Bunny CDN (training media delivery). We require these providers to protect information to a standard consistent with this policy and applicable privacy requirements, and they process it to provide their services to Winonela.',
        'We do not sell your personal information. We do not use your workout or body measurement information for cross-app advertising. We may disclose information when required by law or when needed to protect users, the service, or our legal rights.',
      ]],
      ['Retention and deletion', [
        'We keep account and training information while your account is active and as needed to provide the service. You can delete your Winonela app account and synced training data from Settings → Account → Delete account. This removes the app sign-in and its app data; a separate Winonela website account and Amazon order record are not deleted by this action. We delete information we are not required to keep; limited security or transaction records may be retained as needed to prevent abuse, resolve disputes, or meet legal obligations. You can also contact contact@winonela.com to request access, correction, or deletion.',
      ]],
      ['Security and international processing', [
        'We use access controls and service providers designed to protect information, but no internet transmission or storage system can be guaranteed completely secure. Our providers may process information in countries other than yours, with protections required by applicable law.',
      ]],
      ['Children', [
        'Winonela is not designed for children under 13, and we do not knowingly collect personal information from children under 13. Contact us if you believe a child has provided information so we can address it.',
      ]],
      ['Updates and contact', [
        'We may update this policy as the app or its data practices change. We will post the current version in the app. For privacy questions or requests, contact contact@winonela.com.',
      ]],
    ],
  },
}

export function WinonelaLegalModal({ policy, onClose }) {
  const closeRef = useRef(null)
  const content = POLICIES[policy]

  useEffect(() => {
    closeRef.current?.focus()
    const onKeyDown = event => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  if (!content) return null
  return <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}
    style={{ position:'fixed', inset:0, zIndex:120, display:'flex', alignItems:'center', justifyContent:'center', padding:'max(16px, var(--sat)) 16px max(16px, var(--sab))', background:'rgba(0,0,0,.5)' }}>
    <section role="dialog" aria-modal="true" aria-labelledby="winonela-legal-title"
      style={{ width:'100%', maxWidth:560, maxHeight:'100%', display:'flex', flexDirection:'column', borderRadius:20, background:'var(--bg-el)', color:'var(--label)', boxShadow:'0 20px 70px rgba(0,0,0,.28)', overflow:'hidden', textAlign:'left' }}>
      <header style={{ flex:'none', display:'flex', alignItems:'center', justifyContent:'space-between', gap:16, padding:'18px 20px', borderBottom:'1px solid var(--sep-op)' }}>
        <div>
          <h2 id="winonela-legal-title" style={{ margin:0, fontSize:21, lineHeight:1.25 }}>{content.title}</h2>
          <div className="dim small" style={{ marginTop:4 }}>{content.updated}</div>
        </div>
        <button ref={closeRef} type="button" aria-label="Close policy" onClick={onClose}
          style={{ flex:'none', width:40, height:40, borderRadius:20, background:'var(--bg)', fontSize:25, lineHeight:1 }}>×</button>
      </header>
      <div style={{ overflowY:'auto', overscrollBehavior:'contain', padding:'8px 20px 24px', lineHeight:1.6 }}>
        {content.sections.map(([title, paragraphs]) => <section key={title} style={{ marginTop:18 }}>
          <h3 style={{ margin:'0 0 7px', fontSize:16, fontWeight:650 }}>{title}</h3>
          {paragraphs.map(text => <p key={text} style={{ margin:'0 0 9px', fontSize:14, color:'var(--label-2)' }}>{text}</p>)}
        </section>)}
      </div>
    </section>
  </div>
}
