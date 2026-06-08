import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useWeb3 } from '../context/Web3Context';
import Footer from '../components/Footer';

const Governance = () => {
  const { isConnected, connectWallet } = useWeb3();
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [votingProposal, setVotingProposal] = useState(null); // Proposal being voted on
  const [isSubmittingVote, setIsSubmittingVote] = useState(false);
  const [voteSuccess, setVoteSuccess] = useState(false);
  const [votedChoice, setVotedChoice] = useState(null); // 'yes' or 'no'

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [proposals, setProposals] = useState([
    {
      id: 'PROP-012',
      title: 'Sponsor Arbitrum One Gas Paymaster',
      status: 'Active',
      desc: 'Deploy a Biconomy Paymaster contract on Arbitrum One to fully sponsor all creator operations (posts, likes, follows) to scale user onboarding.',
      yesVotes: 84,
      noVotes: 16,
      endsIn: '3 days left',
      userVoted: null
    },
    {
      id: 'PROP-011',
      title: 'Upgrade AI Model to Llama 3.1 70B',
      status: 'Active',
      desc: 'Upgrade our Groq AI Suggestions backend from Llama-3-8b to the Llama-3.1-70b parameter model to improve caption and hashtag suggestion relevance.',
      yesVotes: 91,
      noVotes: 9,
      endsIn: '5 days left',
      userVoted: null
    },
    {
      id: 'PROP-010',
      title: 'Increase Public Faucet Allowance to 1.0 POL',
      status: 'Passed',
      desc: 'Increase the test token daily faucet allowance from 0.5 POL to 1.0 POL per wallet address to accommodate more creator tests on the Amoy network.',
      yesVotes: 76,
      noVotes: 24,
      endsIn: 'Ended',
      userVoted: null
    },
    {
      id: 'PROP-009',
      title: 'Extend IPFS File Upload Threshold to 15MB',
      status: 'Executed',
      desc: 'Increase the maximum file upload size limit from 10MB to 15MB for high-resolution post formats and videos.',
      yesVotes: 65,
      noVotes: 35,
      endsIn: 'Ended',
      userVoted: null
    }
  ]);

  const handleOpenVoteModal = (proposal) => {
    if (!isConnected) {
      connectWallet();
      return;
    }
    setVotingProposal(proposal);
    setVotedChoice(null);
    setVoteSuccess(false);
    setIsSubmittingVote(false);
  };

  const handleCastVote = (choice) => {
    setVotedChoice(choice);
    setIsSubmittingVote(true);

    // Simulate smart contract interaction (1.5s delay)
    setTimeout(() => {
      setIsSubmittingVote(false);
      setVoteSuccess(true);

      // Dynamically adjust stats in local state
      setProposals(prev => prev.map(p => {
        if (p.id === votingProposal.id) {
          let newYes = p.yesVotes;
          let newNo = p.noVotes;
          if (choice === 'yes') {
            newYes = Math.min(100, p.yesVotes + 1);
            newNo = Math.max(0, 100 - newYes);
          } else {
            newNo = Math.min(100, p.noVotes + 1);
            newYes = Math.max(0, 100 - newNo);
          }
          return {
            ...p,
            yesVotes: newYes,
            noVotes: newNo,
            userVoted: choice
          };
        }
        return p;
      }));

      // Close modal after showing success
      setTimeout(() => {
        setVotingProposal(null);
      }, 1500);
    }, 1500);
  };

  const filteredProposals = proposals.filter(p => {
    if (selectedFilter === 'all') return true;
    return p.status.toLowerCase() === selectedFilter.toLowerCase();
  });

  return (
    <div className="bg-[#131313] text-[#e2e2e2] min-h-screen relative overflow-x-hidden selection:bg-white selection:text-[#131313] animate-fade-in">
      <div className="ambient-light"></div>

      {/* TopNavBar Component (Only if disconnected) */}
      {!isConnected && (
        <nav className="bg-[#131313]/30 backdrop-blur-xl fixed top-0 left-0 right-0 w-full z-50 shadow-[0_0_20px_rgba(255,255,255,0.05)] border-b border-white/5">
          <div className="flex justify-between items-center px-4 md:px-16 py-6 max-w-[1440px] mx-auto">
            <Link to="/" className="flex items-center gap-4">
              <img 
                alt="Socio3 Logo" 
                className="h-8 w-8 object-contain" 
                src="/socio3.png"
              />
              <span className="font-headline-lg-mobile md:font-headline-lg text-xl md:text-3xl tracking-tighter text-white">Socio3</span>
            </Link>
            <div className="hidden md:flex gap-8 items-center">
              <Link className="text-[#c4c7c8] font-medium hover:text-white transition-all duration-300" to="/">Browse Live Feed</Link>
            </div>
            <button 
              onClick={connectWallet}
              className="bg-white text-black font-body-md px-6 py-3 rounded-full hover:shadow-[0_0_20px_rgba(255,255,255,0.2)] transition-all duration-300 scale-95 active:scale-90 flex items-center gap-2"
            >
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>account_balance_wallet</span>
              Connect Wallet
            </button>
          </div>
        </nav>
      )}

      <div className={`px-4 md:px-16 pb-24 max-w-[1440px] mx-auto space-y-16 ${isConnected ? 'pt-12' : 'pt-32'}`}>
        {/* Hero Section */}
        <section className="text-center space-y-6 pt-12 animate-slide-up">
          <span className="font-label-mono text-[#8e9192] uppercase tracking-widest block animate-pulse">Socio3 DAO</span>
          <h1 className="font-display-xl text-white text-glow max-w-4xl mx-auto">
            Decentralized Governance
          </h1>
          <p className="font-body-md text-[#c4c7c8] max-w-2xl mx-auto text-lg font-light leading-relaxed">
            Socio3 is governed directly by its community. Proposal voting power is derived using quadratic metrics based on platform contribution.
          </p>
        </section>

        {/* Proposals Dashboard */}
        <section className="max-w-5xl mx-auto space-y-8 animate-slide-up delay-200">
          
          {/* Filters & Count Header */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center border-b border-white/10 pb-6">
            <div className="flex flex-wrap gap-2 bg-white/5 p-1 border border-white/5 rounded-xl">
              {['all', 'active', 'passed', 'executed'].map((filterOpt) => (
                <button
                  key={filterOpt}
                  onClick={() => setSelectedFilter(filterOpt)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all duration-200 ${
                    selectedFilter === filterOpt 
                      ? 'bg-white text-black shadow-lg font-bold' 
                      : 'text-[#c4c7c8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  {filterOpt}
                </button>
              ))}
            </div>
            <span className="text-xs font-semibold text-[#8e9192] font-mono">{filteredProposals.length} Proposals found</span>
          </div>

          {/* Proposals Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {filteredProposals.map((prop) => (
              <div 
                key={prop.id} 
                className="glass-panel p-6 rounded-2xl flex flex-col justify-between hover:border-white/25 transition-all duration-300 group relative overflow-hidden"
              >
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <span className="font-mono text-xs text-[#8e9192]">{prop.id}</span>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold tracking-wide border ${
                      prop.status === 'Active' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                      prop.status === 'Passed' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                      'bg-white/5 text-white/50 border-white/10'
                    }`}>
                      {prop.status}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-2 group-hover:text-white/80 transition-colors font-['Sora']">{prop.title}</h3>
                  <p className="text-xs text-[#c4c7c8] font-light leading-relaxed mb-6">
                    {prop.desc}
                  </p>
                </div>

                <div className="space-y-4 pt-4 border-t border-white/5">
                  {/* Voting Progress Bar */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-mono text-[#c4c7c8]/60">
                      <span>Yes: {prop.yesVotes}%</span>
                      <span>No: {prop.noVotes}%</span>
                    </div>
                    <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden flex relative shadow-inner">
                      <div 
                        className="bg-white h-full transition-all duration-500 rounded-l-full relative" 
                        style={{ width: `${prop.yesVotes}%` }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent to-white/30 opacity-70"></div>
                      </div>
                      <div className="bg-white/20 h-full flex-grow rounded-r-full"></div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-2 text-xs text-[#c4c7c8]/50">
                    <span className="font-label-mono text-[10px]">{prop.endsIn}</span>
                    
                    {prop.status === 'Active' ? (
                      prop.userVoted ? (
                        <span className="text-white/70 font-label-mono text-[10px] flex items-center gap-1">
                          <span className="material-symbols-outlined text-green-400 text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                          Voted {prop.userVoted.toUpperCase()}
                        </span>
                      ) : (
                        <button 
                          onClick={() => handleOpenVoteModal(prop)}
                          className="bg-white hover:bg-white/80 hover:shadow-[0_0_15px_rgba(255,255,255,0.2)] text-black text-xs font-semibold px-4 py-1.5 rounded-lg transition-all duration-200"
                        >
                          Vote
                        </button>
                      )
                    ) : (
                      <span className="text-[#8e9192] text-[10px] font-label-mono uppercase">Closed</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Voting Modal */}
        {votingProposal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
            <div className="bg-[#181818] border border-white/10 w-full max-w-md p-6 rounded-2xl shadow-2xl relative space-y-6">
              <button 
                onClick={() => setVotingProposal(null)}
                className="absolute top-4 right-4 text-[#c4c7c8] hover:text-white transition-colors"
                disabled={isSubmittingVote}
              >
                <span className="material-symbols-outlined">close</span>
              </button>

              <div className="space-y-2">
                <span className="font-mono text-xs text-[#8e9192]">{votingProposal.id}</span>
                <h3 className="text-xl font-semibold text-white font-['Sora']">{votingProposal.title}</h3>
                <p className="text-xs text-[#c4c7c8] font-light leading-relaxed">
                  Cast your vote on the smart contract proposal. Cast power is quadratic, calculated dynamically by your platform engagement score.
                </p>
              </div>

              {isSubmittingVote ? (
                <div className="flex flex-col items-center justify-center py-8 space-y-4">
                  <div className="w-12 h-12 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                  <span className="text-sm text-[#c4c7c8] font-label-mono animate-pulse">Broadcasting Tx...</span>
                </div>
              ) : voteSuccess ? (
                <div className="flex flex-col items-center justify-center py-8 space-y-4 animate-scale-up">
                  <span className="material-symbols-outlined text-green-400 text-5xl animate-bounce" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                  <span className="text-sm font-semibold text-white font-['Sora']">Vote Submitted Successfully!</span>
                  <span className="text-[10px] font-mono text-[#8e9192]">Tx Receipt Block: #10948523</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => handleCastVote('yes')}
                    className="flex flex-col items-center gap-3 p-4 rounded-xl border border-white/5 hover:border-white/20 hover:bg-white/5 text-center transition-all duration-200 group"
                  >
                    <span className="material-symbols-outlined text-3xl text-emerald-400 group-hover:scale-110 transition-transform">thumb_up</span>
                    <span className="text-sm font-semibold text-white font-['Sora']">Vote YES</span>
                  </button>
                  <button
                    onClick={() => handleCastVote('no')}
                    className="flex flex-col items-center gap-3 p-4 rounded-xl border border-white/5 hover:border-white/20 hover:bg-white/5 text-center transition-all duration-200 group"
                  >
                    <span className="material-symbols-outlined text-3xl text-rose-400 group-hover:scale-110 transition-transform">thumb_down</span>
                    <span className="text-sm font-semibold text-white font-['Sora']">Vote NO</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
};

export default Governance;
